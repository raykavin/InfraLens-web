import { Link } from "react-router";
import { Clock, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/api/client";
import type { Container, DockerStatus, Server } from "@/api/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { LoadingState } from "@/components/LoadingState";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatBytes,
  formatDateTime,
  formatNumber,
  formatRelative,
} from "@/lib/format";
import { dockerStateLabel, errorCategoryLabel } from "@/lib/labels";
import { useCan } from "@/features/auth/hooks";
import {
  ContainerStateBadge,
  CpuValue,
  HealthBadge,
  MemoryValue,
} from "./ContainerBadges";
import { useContainers, useServerDocker, useSetServerDocker } from "./hooks";

// shortcut: the tab shows the first 100 containers (API page cap); the Containers menu pages through all of them.
const INVENTORY_LIMIT = 100;

function Prerequisites() {
  return (
    <Alert>
      <ShieldAlert aria-hidden />
      <AlertTitle>Acesso ao Docker equivale a root</AlertTitle>
      <AlertDescription>
        <p>
          Para ler o Docker, o usuário SSH precisa acessar o socket do daemon
          (ser root ou membro do grupo <code>docker</code>). Esse acesso permite
          controlar o host inteiro; o Infra Lens apenas lê inventário e métricas
          e não altera permissões, grupos ou configurações.
        </p>
        <ul className="mt-2 list-disc pl-5">
          <li>
            CLI <code>docker</code> instalada no servidor (usa{" "}
            <code>docker system dial-stdio</code> pela conexão SSH existente).
          </li>
          <li>
            Daemon em execução e usuário com permissão no socket (configurado
            por você, fora do Infra Lens).
          </li>
          <li>
            Nada é exposto em rede, nenhum agente é instalado e logs, variáveis
            de ambiente e segredos não são lidos.
          </li>
        </ul>
      </AlertDescription>
    </Alert>
  );
}

function Toggle({ server, enabled }: { server: Server; enabled: boolean }) {
  const m = useSetServerDocker();
  const can = useCan();
  const set = (value: boolean) =>
    m.mutate(
      { id: server.id, enabled: value },
      { onError: (e) => toast.error(errorMessage(e)) },
    );
  const disabled =
    !can("containers:write") || m.isPending || server.archived_at !== null;
  return (
    <div className="flex items-center gap-2">
      {enabled ? (
        <Switch
          id="docker-toggle"
          checked
          disabled={disabled}
          onCheckedChange={() => set(false)}
        />
      ) : (
        <ConfirmDialog
          title={`Monitorar Docker em ${server.name}?`}
          description="A coleta usa a credencial SSH do servidor para ler o Docker. Esse usuário precisa de acesso equivalente a root ao daemon; o Infra Lens só observa e não altera nada no servidor."
          confirmLabel="Ativar"
          onConfirm={() => set(true)}
          trigger={
            <Switch id="docker-toggle" checked={false} disabled={disabled} />
          }
        />
      )}
      <Label htmlFor="docker-toggle">Monitoramento Docker</Label>
    </div>
  );
}

function StatusCard({ st }: { st: DockerStatus }) {
  const failing =
    st.state === "failing" ||
    st.state === "partial" ||
    st.state === "host_unavailable";
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Daemon Docker: {dockerStateLabel[st.state] ?? st.state}
          {st.stale && (
            <span className="ml-2 inline-flex items-center gap-1 text-sm font-normal text-muted-foreground">
              <Clock aria-hidden className="size-3.5" /> inventário
              desatualizado
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {failing && st.last_error_category && (
          <Alert
            variant={
              st.state === "host_unavailable" ? "default" : "destructive"
            }
          >
            <AlertTitle>
              {errorCategoryLabel(st.last_error_category)}
            </AlertTitle>
            <AlertDescription>
              {st.last_error_message && <p>{st.last_error_message}</p>}
              {st.state === "host_unavailable" && (
                <p>
                  O host está indisponível; alertas Docker ficam suspensos até
                  ele voltar.
                </p>
              )}
              {st.consecutive_failures > 0 && (
                <p>{st.consecutive_failures} falha(s) consecutiva(s).</p>
              )}
            </AlertDescription>
          </Alert>
        )}
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Item label="Versão do Engine">{st.engine_version || "—"}</Item>
          <Item label="API">{st.api_version || "—"}</Item>
          <Item label="Última coleta">
            {formatRelative(st.last_collection_at)}
          </Item>
          <Item label="Último sucesso">
            {formatDateTime(st.last_success_at)}
          </Item>
          <Item label="Containers">{st.containers_total}</Item>
          <Item label="Em execução">{st.containers_running}</Item>
          <Item label="Unhealthy">{st.containers_unhealthy}</Item>
          <Item label="Sem métricas">{st.stats_missing}</Item>
        </dl>
      </CardContent>
    </Card>
  );
}

function Item({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="break-words tabular-nums">{children}</dd>
    </div>
  );
}

/** Absolute totals of the measured containers next to the host's capacity; percentages are never summed. */
function Totals({ items, st }: { items: Container[]; st: DockerStatus }) {
  const measured = items.filter((c) => c.mem_used_bytes != null);
  const mem = measured.reduce((n, c) => n + (c.mem_used_bytes ?? 0), 0);
  const cpuCores = items.reduce((n, c) => n + (c.cpu_percent ?? 0), 0) / 100;
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
      <Item label="Memória usada pelos containers">
        {measured.length ? formatBytes(mem) : "—"}
        {st.host_memory_bytes != null && (
          <span className="text-muted-foreground">
            {" "}
            de {formatBytes(st.host_memory_bytes)} do host
          </span>
        )}
      </Item>
      <Item label="CPU usada pelos containers">
        {measured.length ? `${formatNumber(cpuCores)} CPU` : "—"}
        {st.host_cpus != null && (
          <span className="text-muted-foreground">
            {" "}
            de {st.host_cpus} do host
          </span>
        )}
      </Item>
      <Item label="Containers medidos">
        {measured.length} de {items.length}
      </Item>
    </dl>
  );
}

function Inventory({ serverId, st }: { serverId: number; st: DockerStatus }) {
  const q = useContainers({
    server_id: serverId,
    sort: "name",
    page: { page: 1, per_page: INVENTORY_LIMIT },
  });
  if (q.isPending) return <LoadingState rows={4} />;
  if (q.isError)
    return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (q.data.total === 0)
    return (
      <EmptyState
        title="Nenhum container encontrado"
        description="O inventário aparece após a primeira coleta Docker bem-sucedida."
      />
    );

  const groups = new Map<string, Container[]>();
  for (const c of q.data.data)
    groups.set(c.compose_project, [
      ...(groups.get(c.compose_project) ?? []),
      c,
    ]);
  const ordered = [...groups.entries()].sort(([a], [b]) =>
    a === "" ? 1 : b === "" ? -1 : a.localeCompare(b),
  );

  return (
    <div className="space-y-4">
      <Totals items={q.data.data} st={st} />
      {q.data.total > INVENTORY_LIMIT && (
        <p className="text-sm text-muted-foreground">
          Mostrando {INVENTORY_LIMIT} de {q.data.total}.{" "}
          <Link to="/containers" className="underline underline-offset-4">
            Ver todos em Containers
          </Link>
        </p>
      )}
      {ordered.map(([project, items]) => (
        <section
          key={project || "-"}
          aria-label={project ? `Projeto Compose ${project}` : "Sem Compose"}
          className="space-y-2"
        >
          <h3 className="text-sm font-medium">
            {project ? `Projeto Compose: ${project}` : "Sem Compose"}{" "}
            <span className="font-normal text-muted-foreground">
              ({items.filter((c) => c.state === "running").length} de{" "}
              {items.length} em execução)
            </span>
          </h3>
          <div
            className="overflow-x-auto rounded-lg border"
            aria-busy={q.isFetching}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Container</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">CPU</TableHead>
                  <TableHead className="text-right">Memória</TableHead>
                  <TableHead className="text-right">Reinícios</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="max-w-72">
                      <Link
                        to={`/containers/${c.id}`}
                        className="block truncate font-medium underline-offset-4 hover:underline"
                        title={c.name}
                      >
                        {c.name}
                      </Link>
                      <div
                        className="truncate text-xs text-muted-foreground"
                        title={c.image}
                      >
                        {c.compose_service ? `${c.compose_service} · ` : ""}
                        {c.image}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <ContainerStateBadge c={c} />
                        <HealthBadge health={c.health} />
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <CpuValue c={c} />
                    </TableCell>
                    <TableCell className="text-right">
                      <MemoryValue c={c} />
                    </TableCell>
                    <TableCell className="num text-right">
                      {c.restart_count}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ))}
    </div>
  );
}

/** Docker tab of the server page: toggle, prerequisites, daemon state and inventory by Compose project. */
export function DockerTab({ server }: { server: Server }) {
  const q = useServerDocker(server.id);
  if (q.isPending) return <LoadingState rows={4} />;
  if (q.isError)
    return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;
  return (
    <div className="space-y-4">
      <Toggle server={server} enabled={d.enabled} />
      {!d.enabled ? (
        <>
          <Prerequisites />
          <p className="text-sm text-muted-foreground">
            Monitoramento Docker desativado. O histórico de containers já
            coletado é preservado.
          </p>
        </>
      ) : (
        <>
          <StatusCard st={d.status} />
          {d.status.state === "pending" ? (
            <EmptyState title="Aguardando a primeira coleta Docker" />
          ) : (
            <Inventory serverId={server.id} st={d.status} />
          )}
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground">
              Pré-requisitos e segurança
            </summary>
            <div className="pt-2">
              <Prerequisites />
            </div>
          </details>
        </>
      )}
    </div>
  );
}

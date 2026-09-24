import { Link, useParams, useSearchParams } from 'react-router'
import { Clock, KeyRound, Pencil, PlugZap } from 'lucide-react'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import type { ServerDetail } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { SectionHead } from '@/components/SectionHead'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { StateBadge } from '@/components/StateBadge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AlertsTable } from '@/features/alerts/AlertsTable'
import { DockerTab } from '@/features/containers/DockerTab'
import { IncidentsTable } from '@/features/incidents/IncidentsTable'
import { KeyInstallDialog } from '@/features/keys/KeyInstallDialog'
import { formatDateTime, formatRelative } from '@/lib/format'
import { errorCategoryLabel } from '@/lib/labels'
import { useCan } from '@/features/auth/hooks'
import { HistorySection } from './HistorySection'
import { ServerConfigTab } from './ServerConfigTab'
import { ServerFormDialog } from './ServerFormDialog'
import { ServerStorageTab } from './ServerStorageTab'
import { ServerSummaryTab } from './ServerSummaryTab'
import { useServer, useTestConnection } from './hooks'

const tabs = {
  summary: 'Resumo',
  metrics: 'Métricas',
  storage: 'Armazenamento',
  docker: 'Docker',
  incidents: 'Incidentes',
  config: 'Configuração',
} as const
type Tab = keyof typeof tabs

/** Name, state, last collection and the main actions stay visible while scrolling. */
function Header({ d }: { d: ServerDetail }) {
  const { server: s, status: st } = d
  const test = useTestConnection()
  const can = useCan()
  const archived = s.archived_at !== null
  return (
    <div className="panel sticky top-(--appbar-h) z-20 space-y-2 rounded-xl px-5 py-4">
      <nav aria-label="Trilha" className="eyebrow [overflow-wrap:anywhere]">
        <Link to="/servers" className="hover:underline">
          Servidores
        </Link>{' '}
        / {s.name}
      </nav>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl leading-tight font-semibold tracking-tight break-words">{s.name}</h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <StateBadge state={st.state} className="text-foreground" />
            <span className="num min-w-0 break-all">
              {s.host}:{s.port}
            </span>
            <span title={formatDateTime(st.last_collection_at)}>Última coleta {formatRelative(st.last_collection_at)}</span>
            {archived && <Badge variant="outline">Arquivado em {formatDateTime(s.archived_at)}</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can('servers:write') && (
            <Button
              variant="outline"
              size="sm"
              disabled={test.isPending || archived}
              onClick={() =>
                test.mutate(s.id, {
                  onSuccess: (r) => (r.ok ? toast.success(`Conexão bem-sucedida em ${r.duration_ms} ms`) : undefined),
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              <PlugZap aria-hidden /> {test.isPending ? 'Testando…' : 'Testar conexão'}
            </Button>
          )}
          {can('keys:install') && (
            <KeyInstallDialog
              serverId={s.id}
              trigger={
                <Button variant="outline" size="sm" disabled={archived}>
                  <KeyRound aria-hidden /> Instalar chave
                </Button>
              }
            />
          )}
          {can('servers:write') && (
            <ServerFormDialog
              server={s}
              trigger={
                <Button variant="outline" size="sm">
                  <Pencil aria-hidden /> Editar
                </Button>
              }
            />
          )}
        </div>
      </div>
      {test.data && !test.data.ok && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Falha no teste de conexão: {errorCategoryLabel(test.data.category)}</AlertTitle>
          <AlertDescription>{test.data.message}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}

export function ServerDetailPage() {
  const id = Number(useParams().id)
  const q = useServer(Number.isInteger(id) ? id : 0)
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: Tab = raw && raw in tabs ? (raw as Tab) : 'summary'
  const setTab = (t: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (t === 'summary') next.delete('tab')
        else next.set('tab', t)
        return next
      },
      { replace: true },
    )

  if (!Number.isInteger(id) || id <= 0) return <EmptyState title="Servidor não encontrado" />
  if (q.isPending) return <LoadingState rows={6} />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />

  const d = q.data
  const st = d.status
  const failed = st.last_result === 'failure' || st.last_result === 'partial'

  return (
    <div className="space-y-6">
      <Header d={d} />
      {failed && (
        <Alert>
          <Clock aria-hidden />
          <AlertTitle>
            {st.last_result === 'partial' ? 'Última coleta parcial' : 'Última coleta falhou'}: {errorCategoryLabel(st.last_error_category)}
          </AlertTitle>
          <AlertDescription>
            {st.last_error_message && <p>{st.last_error_message}</p>}
            {st.consecutive_failures > 0 && <p>{st.consecutive_failures} falha(s) consecutiva(s).</p>}
          </AlertDescription>
        </Alert>
      )}
      <Tabs value={tab} onValueChange={setTab}>
        <div className="overflow-x-auto">
          <TabsList aria-label="Seções do servidor">
            {Object.entries(tabs).map(([value, label]) => (
              <TabsTrigger key={value} value={value}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="summary" className="pt-4">
          <ServerSummaryTab d={d} />
        </TabsContent>
        <TabsContent value="metrics" className="pt-4">
          <HistorySection serverId={d.server.id} cpuCount={st.cpu_count} />
        </TabsContent>
        <TabsContent value="storage" className="pt-4">
          <ServerStorageTab d={d} />
        </TabsContent>
        <TabsContent value="docker" className="pt-4">
          <DockerTab server={d.server} />
        </TabsContent>
        <TabsContent value="incidents" className="space-y-6 pt-4">
          <section aria-labelledby="inc-title" className="panel space-y-4 rounded-xl p-5">
            <SectionHead id="inc-title" eyebrow="Disponibilidade" title="Incidentes de disponibilidade" />
            <IncidentsTable serverId={d.server.id} />
          </section>
          <section aria-labelledby="alerts-title" className="panel space-y-4 rounded-xl p-5">
            <SectionHead id="alerts-title" eyebrow="Limites" title="Alertas" />
            <AlertsTable serverId={d.server.id} />
          </section>
        </TabsContent>
        <TabsContent value="config" className="pt-4">
          <ServerConfigTab d={d} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

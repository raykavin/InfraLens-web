import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { CircleOff, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/api/client'
import type { NotificationRecipient, NotificationRule, NotificationRuleRequest, Severity } from '@/api/types'
import { FormField } from '@/components/FormField'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { alertKindLabel } from '@/lib/labels'
import { useCan } from '@/features/auth/hooks'
import { useServers } from '@/features/servers/hooks'
import { CheckList, type CheckOption } from './CheckList'
import { useRecipients, useSaveRule, useWebhooks } from './hooks'
import { coversDocker as hearsContainers, dockerKinds, hostKinds } from './ruleKinds'

// shortcut: offers the first 100 servers and webhooks (the API's page cap); a searchable picker when installations outgrow it.
const firstPage = { page: 1, per_page: 100 }

type Transition = 'on_open' | 'on_change' | 'on_recovery'

const transitions: CheckOption<Transition>[] = [
  { value: 'on_open', label: 'Abertura', note: 'Também quando um alerta aberto passa a atender a severidade mínima.' },
  { value: 'on_change', label: 'Mudança de severidade', note: 'Agravamento e atenuação de um alerta aberto.' },
  {
    value: 'on_recovery',
    label: 'Recuperação',
    note: 'Só para quem recebeu o problema. Alertas encerrados porque o monitoramento parou não notificam.',
  },
]

const list = (text: string) =>
  text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

const toMinutes = (seconds: number) => String(seconds / 60)
const toSeconds = (minutes: string) => Math.round(Number(minutes) * 60) || 0

/** Every container (no Docker filter, the API's empty lists), or only the projects, services and containers typed. */
type DockerScope = 'all' | 'some'

function initial(r?: NotificationRule) {
  const filtered = Boolean(r && r.compose_projects.length + r.services.length + r.containers.length > 0)
  return {
    name: r?.name ?? '',
    description: r?.description ?? '',
    enabled: r?.enabled ?? true,
    kinds: r?.kinds ?? [],
    min_severity: r?.min_severity ?? ('warning' as Severity),
    on_open: r?.on_open ?? true,
    on_change: r?.on_change ?? false,
    on_recovery: r?.on_recovery ?? true,
    server_ids: r?.server_ids ?? [],
    tags: r?.tags.join(', ') ?? '',
    compose_projects: r?.compose_projects.join(', ') ?? '',
    services: r?.services.join(', ') ?? '',
    containers: r?.containers.join(', ') ?? '',
    docker_scope: (filtered ? 'some' : 'all') as DockerScope,
    cooldown: toMinutes(r?.cooldown_seconds ?? 0),
    repeat: toMinutes(r?.repeat_seconds ?? 0),
    webhook_ids: r?.webhook_ids ?? [],
    user_ids: r?.user_ids ?? [],
  }
}

function Warning({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-start gap-1">
      <TriangleAlert aria-hidden className="mt-px size-3.5 shrink-0 text-status-warning" />
      <span>{children}</span>
    </span>
  )
}

/** Why a chosen user would receive nothing, or less than the rule covers. */
function recipientNote(u: NotificationRecipient, docker: boolean): ReactNode {
  if (u.disabled) return <Warning>Conta desativada: não recebe nada.</Warning>
  if (!u.alerts) return <Warning>O perfil não permite ver alertas: não recebe nada.</Warning>
  return (
    <>
      {u.email && <span className="block break-all">{u.email}</span>}
      {u.devices === 0 ? (
        <Warning>Nenhum navegador com push: não recebe nada até ativar em Minha conta.</Warning>
      ) : (
        <span className="block">{u.devices === 1 ? '1 navegador com push' : `${u.devices} navegadores com push`}</span>
      )}
      {docker && !u.containers && <Warning>Sem acesso a containers: não recebe os alertas de containers.</Warning>}
    </>
  )
}

/** A list the form could not load, with a retry in place (not a submit: it sits inside the form). */
function LoadFailed({ what, retry }: { what: string; retry: () => void }) {
  return (
    <>
      Não foi possível carregar {what}.{' '}
      <Button type="button" variant="link" size="xs" className="h-auto p-0" onClick={retry}>
        Tentar novamente
      </Button>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-t pt-4 first:border-t-0 first:pt-0">
      <h3 className="eyebrow">{title}</h3>
      {children}
    </section>
  )
}

function RuleForm({ rule, onDone }: { rule?: NotificationRule; onDone: () => void }) {
  const [form, setForm] = useState(() => initial(rule))
  const formRef = useRef<HTMLFormElement>(null)
  const save = useSaveRule()
  const canReadUsers = useCan()('users:read')
  const servers = useServers({ page: firstPage })
  const webhooks = useWebhooks({ page: firstPage })
  const users = useRecipients(canReadUsers)
  const err = save.error instanceof ApiError ? save.error : undefined
  const conflict = err?.hasCode('ERR_CONFLICT') ?? false
  const fields: Record<string, string> = { ...err?.fieldErrors(), ...(conflict && { name: 'Já existe uma regra com esse nome' }) }
  // The API states these ranges in seconds; the form asks for minutes.
  if (fields.cooldown_seconds) fields.cooldown_seconds = 'Use de 0 a 1440 minutos.'
  if (fields.repeat_seconds) fields.repeat_seconds = 'Use 0 ou de 15 a 10080 minutos (7 dias).'
  const general = save.isError && Object.keys(fields).length === 0 ? errorMessage(save.error) : ''
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))
  const coversDocker = hearsContainers(form.kinds)
  // "Only the chosen ones" with nothing typed would quietly mean every container.
  const [dockerMissing, setDockerMissing] = useState(false)
  const dockerFilters =
    form.docker_scope === 'all'
      ? { compose_projects: [], services: [], containers: [] }
      : { compose_projects: list(form.compose_projects), services: list(form.services), containers: list(form.containers) }
  const setDocker = <K extends 'compose_projects' | 'services' | 'containers' | 'docker_scope'>(k: K, v: (typeof form)[K]) => {
    set(k, v)
    setDockerMissing(false)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (save.isPending) return
    const typed = dockerFilters.compose_projects.length + dockerFilters.services.length + dockerFilters.containers.length
    if (form.docker_scope === 'some' && typed === 0) {
      setDockerMissing(true)
      requestAnimationFrame(() => document.getElementById('rule-projects')?.focus())
      return
    }
    const body: NotificationRuleRequest = {
      name: form.name,
      description: form.description,
      enabled: form.enabled,
      kinds: form.kinds,
      min_severity: form.min_severity,
      on_open: form.on_open,
      on_change: form.on_change,
      on_recovery: form.on_recovery,
      server_ids: form.server_ids,
      tags: list(form.tags),
      ...dockerFilters,
      cooldown_seconds: toSeconds(form.cooldown),
      repeat_seconds: toSeconds(form.repeat),
      webhook_ids: form.webhook_ids,
      user_ids: form.user_ids,
    }
    save.mutate(
      { id: rule?.id, body },
      {
        onSuccess: () => {
          toast.success(rule ? 'Regra atualizada' : 'Regra criada')
          onDone()
        },
        // After the errors render: the first invalid field, a field's error, or the summary.
        onError: () =>
          requestAnimationFrame(() =>
            formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-field-error], [data-error-summary]')?.focus(),
          ),
      },
    )
  }

  const kindOptions = (kinds: string[]) => kinds.map((k) => ({ value: k, label: alertKindLabel(k) }))

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-5">
      {general && (
        <Alert variant="destructive" role="alert" tabIndex={-1} data-error-summary>
          <AlertDescription>{general}</AlertDescription>
        </Alert>
      )}
      <Section title="Regra">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="rule-name" label="Nome" error={fields.name}>
            <Input required maxLength={100} value={form.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" />
          </FormField>
          <FormField id="rule-desc" label="Descrição" error={fields.description}>
            <Input maxLength={500} value={form.description} onChange={(e) => set('description', e.target.value)} autoComplete="off" />
          </FormField>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Switch id="rule-enabled" checked={form.enabled} onCheckedChange={(v) => set('enabled', v)} aria-describedby="rule-enabled-hint" />
          <Label htmlFor="rule-enabled">Ativa</Label>
          <span id="rule-enabled-hint" className="text-xs text-muted-foreground">
            Desativada, não gera entregas; a configuração fica guardada.
          </span>
        </div>
      </Section>

      <Section title="Gatilhos">
        <div className="space-y-3">
          <p id="rule-kinds-hint" className="text-xs text-muted-foreground">
            Tipos de alerta que disparam a regra. Nenhum marcado: todos os tipos.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <CheckList
              id="rule-host-kinds"
              legend="Alertas de servidores"
              describedBy="rule-kinds-hint"
              options={kindOptions(hostKinds)}
              value={form.kinds}
              onChange={(v) => set('kinds', v)}
              columns={1}
            />
            <CheckList
              id="rule-docker-kinds"
              legend="Alertas de containers"
              describedBy="rule-kinds-hint"
              options={kindOptions(dockerKinds)}
              value={form.kinds}
              onChange={(v) => set('kinds', v)}
              error={fields.kinds}
              columns={1}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Severidade mínima</p>
          <SegmentedControl
            label="Severidade mínima"
            value={form.min_severity}
            onChange={(v) => set('min_severity', v)}
            options={[
              { value: 'warning', label: 'Alerta e crítico' },
              { value: 'critical', label: 'Só crítico' },
            ]}
          />
          <p className="text-xs text-muted-foreground">Atenuação e recuperação comparam a maior severidade que o alerta atingiu.</p>
          {fields.min_severity && (
            <p className="text-sm text-destructive" tabIndex={-1} data-field-error>
              {fields.min_severity}
            </p>
          )}
        </div>
        <CheckList
          id="rule-transitions"
          legend="Transições notificadas"
          options={transitions}
          value={transitions.map((t) => t.value).filter((t) => form[t])}
          onChange={(v) => setForm((f) => ({ ...f, on_open: v.includes('on_open'), on_change: v.includes('on_change'), on_recovery: v.includes('on_recovery') }))}
          error={fields.on_open}
          columns={1}
        />
      </Section>

      <Section title="Filtros">
        <CheckList
          id="rule-servers"
          legend="Servidores"
          hint="Nenhum marcado: todos os servidores."
          options={(servers.data?.data ?? []).map((s) => ({ value: s.id, label: s.name, note: s.host }))}
          value={form.server_ids}
          onChange={(v) => set('server_ids', v)}
          error={fields.server_ids}
          empty={
            servers.isPending ? (
              'Carregando servidores…'
            ) : servers.isError ? (
              <LoadFailed what="os servidores" retry={() => void servers.refetch()} />
            ) : (
              'Nenhum servidor cadastrado.'
            )
          }
        />
        <FormField id="rule-tags" label="Tags" error={fields.tags} hint="Separadas por vírgula; vale o servidor com pelo menos uma delas.">
          <Input value={form.tags} onChange={(e) => set('tags', e.target.value)} autoComplete="off" spellCheck={false} placeholder="producao, web" />
        </FormField>
        <fieldset className="space-y-3">
          <legend className="mb-1.5 text-sm font-medium">Containers</legend>
          <SegmentedControl
            label="Containers que a regra acompanha"
            value={form.docker_scope}
            onChange={(v) => setDocker('docker_scope', v)}
            options={[
              { value: 'all', label: 'Todos os containers' },
              { value: 'some', label: 'Só os escolhidos' },
            ]}
          />
          {!coversDocker ? (
            <p className="text-xs text-muted-foreground">Os tipos marcados não incluem alertas de containers: esta escolha não muda nada.</p>
          ) : form.docker_scope === 'all' ? (
            <p className="text-xs text-muted-foreground">
              Todos os containers dos servidores escolhidos acima, inclusive os que aparecerem depois, sem precisar listá-los; a regra
              continua notificando os alertas dos próprios servidores.
            </p>
          ) : null}
          {form.docker_scope === 'some' && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField
                  id="rule-projects"
                  label="Projetos Compose"
                  error={fields.compose_projects ?? (dockerMissing ? 'Informe pelo menos um projeto, serviço ou container, ou escolha Todos os containers.' : undefined)}
                >
                  <Input
                    value={form.compose_projects}
                    onChange={(e) => setDocker('compose_projects', e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </FormField>
                <FormField id="rule-services" label="Serviços" error={fields.services}>
                  <Input value={form.services} onChange={(e) => setDocker('services', e.target.value)} autoComplete="off" spellCheck={false} />
                </FormField>
                <FormField id="rule-containers" label="Containers" error={fields.containers}>
                  <Input value={form.containers} onChange={(e) => setDocker('containers', e.target.value)} autoComplete="off" spellCheck={false} />
                </FormField>
              </div>
              <p className="text-xs text-muted-foreground">
                Separados por vírgula; vale o container que atender a todos os campos preenchidos. Com qualquer um preenchido, a regra
                deixa de notificar alertas de servidores.
              </p>
            </>
          )}
        </fieldset>
      </Section>

      <Section title="Repetição">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="rule-cooldown"
            label="Intervalo mínimo entre aberturas (minutos)"
            error={fields.cooldown_seconds}
            hint="Para a mesma condição (servidor, tipo e recurso) que abre de novo; 0 desativa, até 1440."
          >
            <Input type="number" inputMode="numeric" min={0} max={1440} value={form.cooldown} onChange={(e) => set('cooldown', e.target.value)} />
          </FormField>
          <FormField
            id="rule-repeat"
            label="Lembrete enquanto aberto (minutos)"
            error={fields.repeat_seconds}
            hint="0 não lembra; de 15 a 10080 (7 dias)."
          >
            <Input type="number" inputMode="numeric" min={0} max={10080} value={form.repeat} onChange={(e) => set('repeat', e.target.value)} />
          </FormField>
        </div>
      </Section>

      <Section title="Destinatários">
        <p className="text-xs text-muted-foreground">
          Cada destino recebe uma entrega por evento, mesmo que várias regras o incluam. Usuários recebem por push em todos os navegadores em
          que ativaram, só dos alertas que os papéis deles permitem ver.
        </p>
        <CheckList
          id="rule-webhooks"
          legend="Webhooks"
          options={(webhooks.data?.data ?? []).map((w) => ({
            value: w.id,
            label: w.name,
            note: w.enabled ? undefined : (
              <span className="flex items-center gap-1">
                <CircleOff aria-hidden className="size-3.5 shrink-0 text-status-neutral" /> Desativado: não recebe eventos.
              </span>
            ),
          }))}
          value={form.webhook_ids}
          onChange={(v) => set('webhook_ids', v)}
          error={fields.webhook_ids}
          empty={
            webhooks.isPending ? (
              'Carregando webhooks…'
            ) : webhooks.isError ? (
              <LoadFailed what="os webhooks" retry={() => void webhooks.refetch()} />
            ) : (
              'Nenhum webhook cadastrado.'
            )
          }
        />
        <CheckList
          id="rule-users"
          legend="Usuários"
          hint="Quem já entrou na plataforma ao menos uma vez."
          options={(users.data ?? []).map((u) => ({ value: u.id, label: u.name || u.email || `Usuário ${u.id}`, note: recipientNote(u, coversDocker) }))}
          value={form.user_ids}
          onChange={(v) => set('user_ids', v)}
          error={fields.user_ids}
          empty={
            !canReadUsers
              ? 'Seu perfil não permite ver os usuários.'
              : users.isPending
                ? 'Carregando usuários…'
                : users.isError
                  ? <LoadFailed what="os usuários" retry={() => void users.refetch()} />
                  : 'Ninguém entrou na plataforma ainda.'
          }
        />
      </Section>

      <DialogFooter>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

type Props = { rule?: NotificationRule; trigger: ReactNode }

export function RuleFormDialog({ rule, trigger }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      {/* A click outside doesn't throw away a half-filled form; Esc and the close button still close it. */}
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{rule ? 'Editar regra' : 'Nova regra'}</DialogTitle>
          <DialogDescription>
            Quais transições de alerta avisam quais webhooks e usuários. A entrega é feita pelo menos uma vez: o destino pode receber uma
            repetição e deve descartá-la pelo ID da entrega.
          </DialogDescription>
        </DialogHeader>
        <RuleForm rule={rule} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

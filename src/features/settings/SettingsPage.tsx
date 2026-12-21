import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Info, TriangleAlert } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { SectionHead } from '@/components/SectionHead'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDateTime, formatDuration } from '@/lib/format'
import { alertKindLabel } from '@/lib/labels'
import { useCan } from '@/features/auth/hooks'
import { AuditTable } from './AuditTable'
import { useSettings, useSystemInfo, useUpdateSettings } from './hooks'
import { SettingsForm } from './SettingsForm'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <SectionHead eyebrow="Em uso" title={title} />
      </CardHeader>
      <CardContent>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">{children}</dl>
      </CardContent>
    </Card>
  )
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="meta-label">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  )
}

const list = (xs: string[] | null) => (xs?.length ? xs.join(', ') : '—')

function Config() {
  const q = useSystemInfo()
  if (q.isPending) return <LoadingState rows={6} />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />
  const s = q.data
  const c = s.collector
  return (
    <div className="space-y-4">
      <Alert role="note">
        <Info aria-hidden />
        <AlertTitle>Valores em uso agora</AlertTitle>
        <AlertDescription>
          <p>
            Os parâmetros operacionais (coleta, incidentes, alertas, Docker e retenção) mudam na aba Parâmetros e valem sem reiniciar. Banco,
            login e cookies, chave mestra, exposição da API, releitura dos cadastros e filtros de sistemas de arquivos vêm de{' '}
            <code>{s.config_file}</code>: altere o arquivo e reinicie a API.
          </p>
        </AlertDescription>
      </Alert>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Exposição">
          <Item label="Endereço">
            {s.exposure.host}:{s.exposure.port}
          </Item>
          <Item label="HTTPS na API">{s.exposure.tls ? 'Sim' : 'Não'}</Item>
          <Item label="Origens permitidas (CORS)">{list(s.exposure.allowed_origins)}</Item>
          <Item label="Autenticação">{s.exposure.authentication}</Item>
          <Item label="Chave mestra">
            {s.security.master_key_source}
            {s.security.master_key_file && <code className="block text-xs">{s.security.master_key_file}</code>}
          </Item>
          <Item label="Versão">
            {s.application.name} {s.application.version}
          </Item>
        </Section>
        <Section title="Coletor">
          <Item label="Situação">{c.running ? 'Em execução' : 'Parado'}</Item>
          <Item label="Último ciclo">{formatDateTime(c.last_tick_at)}</Item>
          <Item label="Servidores agendados">{c.servers}</Item>
          <Item label="Em andamento / limite">
            {c.in_flight} / {c.max_concurrent}
          </Item>
          <Item label="Coletas concluídas / com erro">
            {c.completed} / {c.errors}
          </Item>
          <Item label="Coletas atrasadas">{c.delayed}</Item>
          <Item label="Última leitura dos cadastros">
            {formatDateTime(c.last_refresh_at)}
            {c.last_refresh_error && <span className="block text-destructive">{c.last_refresh_error}</span>}
          </Item>
          <Item label="Clientes de atualização ao vivo">{s.event_subscribers}</Item>
        </Section>
        <Section title="Monitoramento">
          <Item label="Intervalo de coleta">{formatDuration(s.monitoring.collect_interval_seconds)}</Item>
          <Item label="Timeouts (conexão / comando)">
            {formatDuration(s.monitoring.connect_timeout_seconds)} / {formatDuration(s.monitoring.command_timeout_seconds)}
          </Item>
          <Item label="Concorrência máxima">{s.monitoring.max_concurrent}</Item>
          <Item label="Releitura dos cadastros">{formatDuration(s.monitoring.refresh_interval_seconds)}</Item>
          <Item label="Falhas para abrir incidente">{s.monitoring.confirm_failures}</Item>
          <Item label="Sucessos para recuperação">{s.monitoring.recovery_successes}</Item>
          <Item label="Porta SSH padrão">{s.monitoring.default_ssh_port}</Item>
          <Item label="Tipos de FS ignorados">{list(s.monitoring.excluded_fs_types)}</Item>
          <Item label="Montagens ignoradas">{list(s.monitoring.excluded_mount_prefixes)}</Item>
        </Section>
        <Section title="Alertas">
          {Object.entries(s.alerts.thresholds).map(([k, t]) => (
            <Item key={k} label={alertKindLabel(k)}>
              alerta {t.warning}% · crítico {t.critical}%
            </Item>
          ))}
          <Item label="Histerese">{s.alerts.hysteresis} pontos percentuais</Item>
          <Item label="Leituras consecutivas">{s.alerts.min_consecutive}</Item>
          <Item label="Coletas parciais para alerta">{s.alerts.partial_collections}</Item>
        </Section>
        <Section title="Docker">
          <Item label="Intervalo de coleta">{formatDuration(s.docker.collect_interval_seconds)}</Item>
          <Item label="Timeout da coleta">{formatDuration(s.docker.command_timeout_seconds)}</Item>
          <Item label="Concorrência máxima">{s.docker.max_concurrent}</Item>
          <Item label="Falhas para alerta de coleta">{s.docker.confirm_failures}</Item>
          {Object.entries(s.docker.thresholds).map(([k, t]) => (
            <Item key={k} label={k === 'restarts' ? 'Reinícios na janela' : `${alertKindLabel(k)} do container`}>
              alerta {t.warning}
              {k === 'restarts' ? '' : '%'} · crítico {t.critical}
              {k === 'restarts' ? '' : '%'}
            </Item>
          ))}
          <Item label="Janela de reinícios">{formatDuration(s.docker.restart_window_seconds)}</Item>
          <Item label="Alerta de health check (unhealthy)">{s.docker.unhealthy_alerts ? 'Ligado' : 'Desligado'}</Item>
          <Item label="Coletor Docker">
            {s.docker.collector.running ? 'Em execução' : 'Parado'} · {s.docker.collector.servers} servidor(es) ·{' '}
            {s.docker.collector.completed} / {s.docker.collector.errors} concluídas / com erro
          </Item>
        </Section>
        <Section title="Retenção">
          <Item label="Métricas">{formatDuration(s.retention.metrics_seconds)}</Item>
          <Item label="Incidentes, alertas e auditoria encerrados">{formatDuration(s.retention.events_seconds)}</Item>
          <Item label="Entregas de notificações concluídas">{formatDuration(s.retention.deliveries_seconds)}</Item>
          <Item label="Limpeza a cada">{formatDuration(s.retention.cleanup_interval_seconds)}</Item>
          <Item label="Última limpeza">
            {s.retention.last_run ? (
              <>
                {formatDateTime(s.retention.last_run.ran_at)}: {s.retention.last_run.collections} coletas,{' '}
                {s.retention.last_run.incidents} incidentes, {s.retention.last_run.alerts} alertas, {s.retention.last_run.audit_events}{' '}
                eventos e {s.retention.last_run.deliveries ?? 0} entregas removidos
                {s.retention.last_run.error && <span className="block text-destructive">{s.retention.last_run.error}</span>}
              </>
            ) : (
              'Ainda não executada'
            )}
          </Item>
          <Item label="Observação">
            Incidentes e alertas abertos nunca são removidos, nem as entregas pendentes ou de alertas abertos.
          </Item>
        </Section>
      </div>
    </div>
  )
}

function Parameters() {
  const can = useCan()
  const q = useSettings()
  const update = useUpdateSettings()
  if (q.isPending) return <LoadingState rows={8} />
  // A failed refresh keeps the data, and with it the form and any edits in progress.
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />
  const s = q.data
  return (
    <div className="space-y-4">
      {s.problem && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden />
          <AlertTitle>Valores salvos fora de uso</AlertTitle>
          <AlertDescription>
            <p>
              Na inicialização, os valores salvos aqui não se encaixavam no arquivo de configuração (por exemplo, os tempos limite do arquivo
              aumentaram). Os valores do arquivo estão em uso até que você revise e salve de novo.
            </p>
          </AlertDescription>
        </Alert>
      )}
      <p className="text-sm text-muted-foreground">
        Valem sem reiniciar a API. Precedência: arquivo de configuração, depois o valor global salvo aqui, depois a exceção de cada servidor
        (limites de alerta, na aba Configuração do servidor).
        {s.updated_at && (
          <>
            {' '}
            Última alteração por {s.updated_by || 'alguém'} em {formatDateTime(s.updated_at)}.
          </>
        )}
      </p>
      <SettingsForm settings={s} inherited="padrão do arquivo" own="Alterado" canEdit={can('settings:write')} save={update.mutateAsync} />
    </div>
  )
}

const tabs = [
  { id: 'params', label: 'Parâmetros', perm: 'settings:read' },
  { id: 'in-use', label: 'Em uso', perm: 'system:read' },
  { id: 'audit', label: 'Auditoria', perm: 'audit:read' },
] as const

const sectionText = { params: 'Parâmetros operacionais e padrões', 'in-use': 'os valores em uso', audit: 'a trilha de auditoria' } as const

/** The page description, naming only the sections the profile sees. */
function describe(ids: (keyof typeof sectionText)[]): string {
  const parts = ids.map((id) => sectionText[id])
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}` : (parts[0] ?? '')
  return text && text[0].toUpperCase() + text.slice(1) + '.'
}

export function SettingsPage() {
  const can = useCan()
  const allowed = tabs.filter((t) => can(t.perm))
  const [params, setParams] = useSearchParams()
  const tab = allowed.find((t) => t.id === params.get('tab'))?.id ?? allowed[0]?.id
  const setTab = (t: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (t === allowed[0]?.id) next.delete('tab')
        else next.set('tab', t)
        return next
      },
      { replace: true },
    )
  return (
    <>
      <PageHeader eyebrow="Plataforma" title="Configurações gerais" description={describe(allowed.map((t) => t.id))} />
      {tab === undefined ? (
        <EmptyState title="Sem acesso às configurações" description="Seu perfil não inclui a leitura das configurações." />
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList aria-label="Seções das configurações">
            {allowed.map((t) => (
              <TabsTrigger key={t.id} value={t.id}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {/* Kept mounted, so a look at another tab doesn't discard edits in progress. */}
          {allowed.some((t) => t.id === 'params') && (
            <TabsContent value="params" forceMount className="pt-4 data-[state=inactive]:hidden">
              <Parameters />
            </TabsContent>
          )}
          <TabsContent value="in-use" className="pt-4">
            <Config />
          </TabsContent>
          <TabsContent value="audit" className="pt-4">
            <section aria-label="Trilha de auditoria" className="panel rounded-xl p-5">
              <AuditTable />
            </section>
          </TabsContent>
        </Tabs>
      )}
    </>
  )
}

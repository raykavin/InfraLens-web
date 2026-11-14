import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { PageHeader } from '@/components/PageHeader'
import { SectionHead } from '@/components/SectionHead'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { chartPeriods, useDefaultPeriod } from '@/hooks/usePeriod'
import { usePersistentState } from '@/hooks/usePersistentState'
import { setPreference, usePreference } from '@/hooks/usePreferences'
import { themes, useTheme } from '@/hooks/useTheme'
import { formatDateTime, isTimeZone } from '@/lib/format'
import { profileLabel } from '@/lib/labels'
import { useCan, useSession } from '@/features/auth/hooks'
import { useContainerGrouping, useContainerView } from '@/features/containers/hooks'
import { useServerDensity, useServerView } from '@/features/overview/hooks'
import { useDashboardLayout } from '@/features/overview/useDashboardLayout'
import { PushDevices } from './PushDevices'
import { SyncStatus } from './SyncStatus'

const themeLabel: Record<(typeof themes)[number], string> = { system: 'Do sistema', light: 'Claro', dark: 'Escuro' }
const periodLabel: Record<(typeof chartPeriods)[number], string> = { '1h': '1 h', '24h': '24 h', '7d': '7 dias' }
const dateOrders = ['br', 'iso'] as const
const dateOrderLabel: Record<(typeof dateOrders)[number], string> = { br: 'dd/mm/aaaa', iso: 'aaaa-mm-dd' }
const BROWSER = 'browser'

// A new time zone or date order formats every date again by remounting the
// page; this is the control to give the focus back to afterwards.
let refocus: string | null = null

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="meta-label">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  )
}

function Identity() {
  const q = useSession()
  const can = useCan()
  if (q.isPending) return <LoadingState rows={4} />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />
  const { user, roles, profiles, expires_at } = q.data
  return (
    <section aria-labelledby="identity-title" className="panel space-y-4 rounded-xl p-5">
      <SectionHead
        id="identity-title"
        eyebrow="SSO"
        title="Identidade"
        subtitle="Vem do provedor de identidade da organização; seus dados e papéis são alterados lá."
      />
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <Item label="Nome">{user.name || '—'}</Item>
        <Item label="Usuário">{user.username || '—'}</Item>
        <Item label="E-mail">{user.email || '—'}</Item>
        <Item label="Identificador no SSO">
          <code className="text-xs break-all">{user.subject}</code>
        </Item>
        <Item label="Papéis reconhecidos">{roles.length ? roles.join(', ') : '—'}</Item>
        <Item label="Perfis">{profiles.map((p) => profileLabel[p] ?? p).join(', ') || '—'}</Item>
        <Item label="Sessão válida até">{formatDateTime(expires_at)}</Item>
      </dl>
      {can('access:read') && (
        <Link to="/access" className="inline-block text-sm font-medium text-info-text underline-offset-4 hover:underline">
          Ver o que cada perfil permite
        </Link>
      )}
    </section>
  )
}

/** A preference: its name (and what it affects) on the left, the choice on the right. */
function Pref({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t pt-4 first:border-t-0 first:pt-0 md:flex-row md:items-center md:justify-between md:gap-6">
      <div className="min-w-0">
        {htmlFor ? (
          <Label htmlFor={htmlFor}>{label}</Label>
        ) : (
          <p className="text-sm font-medium">{label}</p>
        )}
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

function Preferences() {
  const [theme, setTheme] = useTheme()
  const [view, setView] = useServerView()
  const [density, setDensity] = useServerDensity()
  const [containerView, setContainerView] = useContainerView()
  const [grouping, setGrouping] = useContainerGrouping()
  const [period, setPeriod] = useDefaultPeriod()
  const [dateOrder, setDateOrder] = usePersistentState('format.date', 'br', dateOrders)
  const rawZone = usePreference('format.timeZone')
  const zone = typeof rawZone === 'string' && isTimeZone(rawZone) ? rawZone : BROWSER
  const layout = useDashboardLayout()
  const customLayout = usePreference('overview.layout') !== undefined
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const zones = Intl.supportedValuesOf('timeZone').filter((z) => z !== 'UTC')
  const [said, say] = useState('')
  useEffect(() => {
    if (!refocus) return
    const target = refocus
    refocus = null
    requestAnimationFrame(() => document.querySelector<HTMLElement>(target)?.focus())
  }, [])

  return (
    <section aria-labelledby="prefs-title" className="panel space-y-4 rounded-xl p-5">
      <SectionHead
        id="prefs-title"
        eyebrow="Preferências"
        title="Aparência e visualização"
        subtitle="Salvas na sua conta: valem em qualquer navegador em que você entrar."
        aside={<SyncStatus />}
      />
      <div className="space-y-4">
        <Pref label="Tema">
          <SegmentedControl label="Tema" value={theme} onChange={setTheme} options={themes.map((t) => ({ value: t, label: themeLabel[t] }))} />
        </Pref>
        <Pref label="Servidores na visão geral" hint="Modo e densidade da grade de servidores.">
          <SegmentedControl
            label="Modo da visão geral"
            value={view}
            onChange={setView}
            options={[
              { value: 'grid', label: 'Grade' },
              { value: 'table', label: 'Tabela' },
            ]}
          />
          <SegmentedControl
            label="Densidade da visão geral"
            value={density}
            onChange={setDensity}
            options={[
              { value: 'comfortable', label: 'Confortável' },
              { value: 'compact', label: 'Compacta' },
            ]}
          />
        </Pref>
        <Pref label="Containers" hint="Modo e agrupamento da lista de containers.">
          <SegmentedControl
            label="Modo da lista de containers"
            value={containerView}
            onChange={setContainerView}
            options={[
              { value: 'table', label: 'Tabela' },
              { value: 'grid', label: 'Grade' },
            ]}
          />
          <SegmentedControl
            label="Agrupamento dos containers"
            value={grouping}
            onChange={setGrouping}
            options={[
              { value: 'none', label: 'Sem grupos' },
              { value: 'server', label: 'Servidor' },
              { value: 'project', label: 'Compose' },
            ]}
          />
        </Pref>
        <Pref label="Painel da visão geral" hint="Ordem, tamanho e visibilidade dos widgets; personalize pela própria visão geral.">
          {/* Never disabled: the focus stays on it and the result is announced. */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (customLayout) layout.reset()
              say(customLayout ? 'Layout padrão restaurado.' : 'O painel já está no layout padrão.')
            }}
          >
            Restaurar o padrão
          </Button>
          <span className="sr-only" aria-live="polite">
            {said}
          </span>
        </Pref>
        <Pref label="Período padrão dos gráficos" hint="Usado no histórico de servidores e containers quando o link não traz um período.">
          <SegmentedControl
            label="Período padrão dos gráficos"
            value={period}
            onChange={setPeriod}
            options={chartPeriods.map((p) => ({ value: p, label: periodLabel[p] }))}
          />
        </Pref>
        <Pref label="Fuso horário" htmlFor="pref-time-zone" hint={`Datas e horas exibidas. Agora: ${formatDateTime(new Date().toISOString())}.`}>
          <Select
            value={zone}
            onValueChange={(v) => {
              refocus = '#pref-time-zone'
              setPreference('format.timeZone', v === BROWSER ? null : v)
            }}
          >
            <SelectTrigger id="pref-time-zone" className="w-72 max-w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={BROWSER}>Do navegador ({browserZone})</SelectItem>
              <SelectItem value="UTC">UTC</SelectItem>
              {zones.map((z) => (
                <SelectItem key={z} value={z}>
                  {z}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Pref>
        <Pref label="Formato de data">
          <div id="pref-date-format">
            <SegmentedControl
              label="Formato de data"
              value={dateOrder}
              onChange={(v) => {
                refocus = '#pref-date-format [aria-pressed="true"]'
                setDateOrder(v)
              }}
              options={dateOrders.map((d) => ({ value: d, label: dateOrderLabel[d] }))}
            />
          </div>
        </Pref>
      </div>
    </section>
  )
}

export function AccountPage() {
  return (
    <>
      <PageHeader
        eyebrow="Plataforma"
        title="Minha conta"
        description="Sua identidade no SSO, as suas preferências e os navegadores em que você recebe notificações."
      />
      {/* grid-cols-1 (minmax(0, 1fr)) lets the column shrink below fixed-width controls on a phone. */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="grid gap-4">
          <Identity />
          <PushDevices />
        </div>
        <Preferences />
      </div>
    </>
  )
}

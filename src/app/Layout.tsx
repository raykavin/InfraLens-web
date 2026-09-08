import { useEffect, useId, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import {
  Bell,
  ChevronRight,
  Boxes,
  CircleAlert,
  CircleUser,
  History,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  MonitorCheck,
  Loader,
  Menu,
  Monitor,
  Moon,
  Radio,
  Server,
  Settings,
  ShieldCheck,
  TriangleAlert,
  Sun,
  Webhook,
  WifiOff,
  type LucideIcon,
} from 'lucide-react'
import type { Permission } from '@/api/types'
import { BrandMark } from '@/components/BrandMark'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { usePushInPage } from '@/features/account/usePushInPage'
import { useAlerts } from '@/features/alerts/hooks'
import { useCan } from '@/features/auth/hooks'
import { UserBlock } from '@/features/auth/UserBlock'
import { useSystemInfo } from '@/features/settings/hooks'
import { useFormatPreferences } from '@/hooks/useFormatPreferences'
import { useLiveEvents, type LiveStatus } from '@/hooks/useLiveEvents'
import { usePersistentState } from '@/hooks/usePersistentState'
import { useTheme } from '@/hooks/useTheme'
import { useHasUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

type NavItem = { to: string; label: string; icon: LucideIcon; perm: Permission; end?: boolean }

const nav: { id: string; label?: string; items: NavItem[] }[] = [
  {
    id: 'monitoring',
    items: [
      { to: '/', label: 'Visão geral', icon: LayoutDashboard, perm: 'monitoring:read', end: true },
      { to: '/servers', label: 'Servidores', icon: Server, perm: 'servers:read' },
      { to: '/containers', label: 'Containers', icon: Boxes, perm: 'containers:read' },
      { to: '/credentials', label: 'Credenciais SSH', icon: KeyRound, perm: 'credentials:read' },
      { to: '/alerts', label: 'Alertas', icon: Bell, perm: 'alerts:read' },
      { to: '/incidents', label: 'Incidentes', icon: CircleAlert, perm: 'incidents:read' },
    ],
  },
  {
    id: 'notifications',
    label: 'Notificações',
    items: [
      { to: '/notifications/rules', label: 'Regras', icon: ListChecks, perm: 'notifications:read' },
      { to: '/notifications/deliveries', label: 'Entregas', icon: History, perm: 'notifications:read' },
      { to: '/notifications/webhooks', label: 'Webhooks', icon: Webhook, perm: 'notifications:read' },
    ],
  },
  {
    id: 'platform',
    label: 'Plataforma',
    items: [
      { to: '/platform', label: 'Monitoramento', icon: MonitorCheck, perm: 'platform:read' },
      { to: '/settings', label: 'Configurações gerais', icon: Settings, perm: 'system:read' },
      { to: '/access', label: 'Acessos', icon: ShieldCheck, perm: 'access:read' },
      { to: '/account', label: 'Minha conta', icon: CircleUser, perm: 'account:self' },
    ],
  },
]

/** Query parameter that turns the overview into its customization mode. */
export const CUSTOMIZE_PARAM = 'painel'

const sidebarModes = ['expanded', 'collapsed'] as const
/** The desktop sidebar expanded or reduced to its icons, saved in the user's account. */
const useSidebarMode = () => usePersistentState('layout.sidebar', 'expanded', sidebarModes)

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <NavLink to="/" className="flex w-fit rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring">
      <BrandMark compact={compact} />
    </NavLink>
  )
}

function NavItems({ onNavigate, collapsed = false }: { onNavigate?: () => void; collapsed?: boolean }) {
  const can = useCan()
  const uid = useId() // rendered twice: in the sidebar and in the mobile menu
  return (
    <nav aria-label="Principal" className={collapsed ? 'space-y-4' : 'space-y-7'}>
      {nav.map((group) => {
        const items = group.items.filter((n) => can(n.perm))
        if (!items.length) return null
        return (
          <div key={group.id}>
            {group.label &&
              (collapsed ? (
                // Icons only: a line between the groups, the name kept for screen readers.
                <p id={`${uid}-nav-${group.id}`} className="mx-2 mb-3 border-t pt-0">
                  <span className="sr-only">{group.label}</span>
                </p>
              ) : (
                <p id={`${uid}-nav-${group.id}`} className="eyebrow mb-2 px-3 text-faint">
                  {group.label}
                </p>
              ))}
            <NavList
              items={items}
              labelledBy={group.label ? `${uid}-nav-${group.id}` : undefined}
              onNavigate={onNavigate}
              collapsed={collapsed}
            />
          </div>
        )
      })}
    </nav>
  )
}

function NavList({
  items,
  labelledBy,
  onNavigate,
  collapsed,
}: {
  items: NavItem[]
  labelledBy?: string
  onNavigate?: () => void
  collapsed: boolean
}) {
  return (
    <ul className="space-y-0.5" aria-labelledby={labelledBy}>
      {items.map(({ to, label, icon: Icon, end }) => {
        // NavLink marks the active item with aria-current="page"; the styles follow it. A string className
        // (not NavLink's function) also survives the tooltip trigger, which merges class names.
        const link = (
          <NavLink
            to={to}
            end={end}
            onClick={onNavigate}
            className={cn(
              'group relative flex min-h-10 items-center gap-3 rounded-md text-[14px] font-medium text-muted-foreground outline-none transition-colors hover:bg-(--hover) hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring',
              collapsed ? 'justify-center px-0' : 'px-3',
              // The active item: tinted, bold, and a green bar on its edge (as in the reference's navigation).
              'aria-[current=page]:bg-sidebar-active aria-[current=page]:font-semibold aria-[current=page]:text-foreground',
              'aria-[current=page]:before:absolute aria-[current=page]:before:inset-y-2 aria-[current=page]:before:left-0 aria-[current=page]:before:w-[3px] aria-[current=page]:before:rounded-r-full aria-[current=page]:before:bg-primary',
            )}
          >
            <Icon
              aria-hidden
              className="size-[18px] shrink-0 text-faint group-hover:text-muted-foreground group-aria-[current=page]:text-brand-text"
            />
            <span className={collapsed ? 'sr-only' : undefined}>{label}</span>
          </NavLink>
        )
        return (
          <li key={to}>
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            ) : (
              link
            )}
          </li>
        )
      })}
    </ul>
  )
}

// Connection of this browser to the platform (not the state of any server).
const live: Record<LiveStatus, { icon: LucideIcon; label: string; className: string; spin?: boolean }> = {
  live: { icon: Radio, label: 'Ao vivo', className: 'text-status-good' },
  connecting: { icon: Loader, label: 'Conectando…', className: 'text-muted-foreground', spin: true },
  reconnecting: { icon: Loader, label: 'Reconectando…', className: 'text-status-warning', spin: true },
  offline: { icon: WifiOff, label: 'Sem conexão', className: 'text-status-critical' },
}

function LiveIndicator({ status, compact, pill }: { status: LiveStatus; compact?: boolean; pill?: boolean }) {
  const s = live[status]
  const Icon = s.icon
  return (
    <p
      role="status"
      title="Conexão deste navegador com a plataforma (não é o estado dos servidores)"
      className={cn('flex items-center gap-2 text-sm', pill && 'h-(--h-sm) rounded-md border bg-card px-2.5')}
    >
      <Icon aria-hidden className={cn('size-4 shrink-0', s.className, s.spin && 'motion-safe:animate-spin')} />
      <span className={compact ? 'sr-only' : 'text-muted-foreground'}>
        <span className="sr-only">Conexão com a plataforma: </span>
        {s.label}
      </span>
    </p>
  )
}

type ThemeProps = { theme: ReturnType<typeof useTheme>[0]; setTheme: ReturnType<typeof useTheme>[1] }

// Stateless: Layout owns the one useTheme(), so the sidebar and the drawer never disagree.
function ThemeToggle({ theme, setTheme }: ThemeProps) {
  return (
    <SegmentedControl
      label="Tema"
      value={theme}
      onChange={setTheme}
      iconOnly
      options={[
        { value: 'system', label: 'Tema do sistema', icon: Monitor },
        { value: 'light', label: 'Tema claro', icon: Sun },
        { value: 'dark', label: 'Tema escuro', icon: Moon },
      ]}
    />
  )
}

/** Where the user is: the navigation group and item of the current route. */
function Breadcrumb() {
  const { pathname } = useLocation()
  let found: { group?: string; label: string } | undefined
  let best = -1
  for (const g of nav) {
    for (const n of g.items) {
      const match = n.end ? pathname === n.to : pathname === n.to || pathname.startsWith(`${n.to}/`)
      if (match && n.to.length > best) {
        best = n.to.length
        found = { group: g.label ?? 'Monitoramento', label: n.label }
      }
    }
  }
  if (!found) return null
  return (
    <nav aria-label="Você está em" className="flex min-w-0 items-center gap-2 text-sm">
      <span className="eyebrow text-faint">{found.group}</span>
      <ChevronRight aria-hidden className="size-3.5 shrink-0 text-faint" />
      <span className="truncate font-semibold">{found.label}</span>
    </nav>
  )
}

const onePage = { page: 1, per_page: 1 }

/** Open alerts and critical ones at a glance, as in the reference's header; a link to the alerts. */
function AlertsChip() {
  const can = useCan()
  const allowed = can('alerts:read')
  const open = useAlerts({ status: 'open', page: onePage })
  const critical = useAlerts({ status: 'open', severity: 'critical', page: onePage })
  if (!allowed || !open.data || !critical.data) return null
  const [n, c] = [open.data.total, critical.data.total]
  return (
    <Link
      to="/alerts"
      aria-label={`Alertas ativos: ${n}, críticos: ${c}. Ver alertas`}
      className="flex h-(--h-sm) items-center gap-2.5 rounded-md border bg-card px-2.5 text-sm outline-none transition-colors hover:bg-raised focus-visible:ring-3 focus-visible:ring-ring"
    >
      <TriangleAlert aria-hidden className={cn('size-4', n > 0 ? 'text-status-warning' : 'text-faint')} />
      <span className="text-muted-foreground">Alertas ativos</span>
      <span className="num rounded-sm bg-surface-3 px-1.5 font-semibold">{formatNumber(n)}</span>
      <span aria-hidden className="h-4 w-px bg-border" />
      <span className="text-muted-foreground">Críticos</span>
      <span className={cn('num rounded-sm px-1.5 font-semibold', c > 0 ? 'bg-status-critical/15 text-status-critical' : 'bg-surface-3')}>
        {formatNumber(c)}
      </span>
    </Link>
  )
}

/** Product and version, at the foot of the navigation. */
function Version() {
  const q = useSystemInfo()
  if (!q.data) return null
  return (
    <p className="px-1 text-2xs text-faint">
      Infra Lens <span className="num">v{q.data.application.version}</span>
    </p>
  )
}

/** Sidebar content, shared by the fixed sidebar and the drawer (which also holds the top bar's controls). */
function SidebarBody({
  status,
  theme,
  onNavigate,
  drawer,
  collapsed = false,
}: {
  status: LiveStatus
  theme: ThemeProps
  onNavigate?: () => void
  drawer?: boolean
  collapsed?: boolean
}) {
  return (
    <div className="flex h-full flex-col gap-8">
      <NavItems onNavigate={onNavigate} collapsed={collapsed} />
      <div className="mt-auto space-y-3">
        <div className={cn('rounded-lg border bg-surface-2', collapsed ? 'p-1.5' : 'p-3')}>
          <UserBlock compact={collapsed} />
        </div>
        {drawer && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <LiveIndicator status={status} />
            <ThemeToggle {...theme} />
          </div>
        )}
        {!collapsed && <Version />}
      </div>
    </div>
  )
}

/** The desktop header: the menu button and where you are on the left; alerts, connection and theme on the right. */
function TopBar({ status, theme, collapsed, onToggle }: { status: LiveStatus; theme: ThemeProps; collapsed: boolean; onToggle: () => void }) {
  const label = collapsed ? 'Expandir o menu' : 'Recolher o menu'
  return (
    <header className="sticky top-0 z-30 hidden h-(--appbar-h) items-center gap-4 border-b bg-background/80 pr-8 pl-4 backdrop-blur-md lg:flex">
      <Button variant="ghost" size="icon" onClick={onToggle} aria-label={label} title={label} aria-expanded={!collapsed} aria-controls="app-sidebar">
        <Menu aria-hidden />
      </Button>
      <Breadcrumb />
      <div className="ml-auto flex items-center gap-2.5">
        <AlertsChip />
        <LiveIndicator status={status} pill />
        <ThemeToggle {...theme} />
      </div>
    </header>
  )
}

export function Layout() {
  const status = useLiveEvents()
  usePushInPage()
  const [theme, setTheme] = useTheme()
  const formatKey = useFormatPreferences()
  // A new format (maybe chosen in another tab) waits while a form has unsaved edits: remounting would discard them.
  const editing = useHasUnsavedChanges()
  const [appliedKey, setAppliedKey] = useState(formatKey)
  if (appliedKey !== formatKey && !editing) setAppliedKey(formatKey)
  const [open, setOpen] = useState(false)
  const [sidebar, setSidebar] = useSidebarMode()
  const collapsed = sidebar === 'collapsed'

  // The drawer closes once the window is wide enough for the fixed sidebar.
  useEffect(() => {
    const q = window.matchMedia('(min-width: 1024px)')
    const onChange = () => q.matches && setOpen(false)
    q.addEventListener('change', onChange)
    return () => q.removeEventListener('change', onChange)
  }, [])

  return (
    <div className={cn('min-h-svh motion-safe:transition-[padding] motion-safe:duration-200', collapsed ? 'lg:pl-(--sidebar-w-collapsed)' : 'lg:pl-(--sidebar-w)')}>
      <a href="#main" className="sr-only z-50 rounded-md bg-background px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Pular para o conteúdo
      </a>
      <aside
        id="app-sidebar"
        aria-label="Menu lateral"
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden flex-col border-r bg-sidebar motion-safe:transition-[width] motion-safe:duration-200 lg:flex',
          collapsed ? 'w-(--sidebar-w-collapsed)' : 'w-(--sidebar-w)',
        )}
      >
        <div className={cn('flex h-(--appbar-h) shrink-0 items-center border-b', collapsed ? 'justify-center' : 'px-5')}>
          <Brand compact={collapsed} />
        </div>
        <div className={cn('flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto py-6', collapsed ? 'px-2.5' : 'px-3')}>
          <SidebarBody status={status} theme={{ theme, setTheme }} collapsed={collapsed} />
        </div>
      </aside>
      <TopBar
        status={status}
        theme={{ theme, setTheme }}
        collapsed={collapsed}
        onToggle={() => setSidebar(collapsed ? 'expanded' : 'collapsed')}
      />
      <header className="sticky top-0 z-30 flex h-(--appbar-h) items-center gap-3 border-b bg-sidebar/90 px-4 backdrop-blur-md lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Abrir menu">
              <Menu aria-hidden />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="gap-6 overflow-y-auto overscroll-contain bg-sidebar px-3 py-4 data-[side=left]:w-(--sidebar-w)">
            <SheetHeader className="p-0">
              <SheetTitle asChild>
                <div className="px-2">
                  <Brand />
                </div>
              </SheetTitle>
              <SheetDescription className="sr-only">Menu de navegação</SheetDescription>
            </SheetHeader>
            <SidebarBody status={status} theme={{ theme, setTheme }} onNavigate={() => setOpen(false)} drawer />
          </SheetContent>
        </Sheet>
        <Brand />
        <div className="ml-auto">
          <LiveIndicator status={status} compact />
        </div>
      </header>
      {(status === 'reconnecting' || status === 'offline') && (
        <p role="status" className="border-b border-status-warning/30 bg-status-warning/10 px-4 py-2 text-center text-sm font-medium sm:px-8">
          {status === 'offline'
            ? 'Sem conexão com a plataforma: os dados exibidos podem estar desatualizados. Recarregue a página para tentar de novo.'
            : 'Conexão com a plataforma interrompida: os dados exibidos podem estar desatualizados. Reconectando…'}
        </p>
      )}
      {/* Remounted when the time zone or date order changes, so every date is formatted again. */}
      <main key={appliedKey} id="main" tabIndex={-1} className="mx-auto w-full max-w-[1680px] min-w-0 space-y-6 px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-7">
        <Outlet />
      </main>
    </div>
  )
}

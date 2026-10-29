import { Link, useSearchParams } from 'react-router'
import { LayoutGrid, OctagonAlert } from 'lucide-react'
import { CUSTOMIZE_PARAM } from '@/app/Layout'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime, formatRelative } from '@/lib/format'
import { AttentionWidget } from './AttentionWidget'
import { DashboardGrid } from './DashboardGrid'
import { IncidentsWidget } from './IncidentsWidget'
import { PressureWidget } from './PressureWidget'
import { ServerBoard } from './ServerBoard'
import { SummaryWidget } from './SummaryWidget'
import { TrendsWidget } from './TrendsWidget'
import { useOverview } from './hooks'
import type { WidgetState } from './dashboardLayout'
import { useDashboardLayout } from './useDashboardLayout'

export function OverviewPage() {
  const q = useOverview()
  const { layout, update, reset } = useDashboardLayout()
  const [params, setParams] = useSearchParams()
  const editing = params.get(CUSTOMIZE_PARAM) === 'editar'
  const done = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete(CUSTOMIZE_PARAM)
        return next
      },
      { replace: true },
    )
  const toggleEditing = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (editing) next.delete(CUSTOMIZE_PARAM)
        else next.set(CUSTOMIZE_PARAM, 'editar')
        return next
      },
      { replace: true },
    )
  const attentionHidden = layout.some((w) => w.id === 'attention' && w.hidden)

  const render = (w: WidgetState) => {
    switch (w.id) {
      case 'summary':
        return q.data ? <SummaryWidget o={q.data} /> : null
      case 'attention':
        return <AttentionWidget height={w.height} />
      case 'pressure':
        return q.data ? <PressureWidget pressure={q.data.pressure} /> : null
      case 'trends':
        return <TrendsWidget height={w.height} />
      case 'incidents':
        return <IncidentsWidget height={w.height} />
      case 'servers':
        return <ServerBoard />
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Operação"
        title="Visão geral"
        description={
          q.data && (
            <span title={formatDateTime(q.data.last_collection_at)}>
              Estado da infraestrutura monitorada. Última coleta {formatRelative(q.data.last_collection_at)}.
            </span>
          )
        }
        actions={
          <Button
            variant={editing ? 'default' : 'outline'}
            data-customize-toggle=""
            aria-pressed={editing}
            title="Mover, ocultar e redimensionar os blocos do painel"
            onClick={toggleEditing}
          >
            <LayoutGrid aria-hidden /> {editing ? 'Concluir personalização' : 'Personalizar painel'}
          </Button>
        }
      />
      {/* Critical alerts stay reachable even when their panel is hidden. */}
      {attentionHidden && (q.data?.alerts.critical ?? 0) > 0 && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-status-critical/40 bg-status-critical/10 px-4 py-2.5 text-sm">
          <OctagonAlert aria-hidden className="size-4 shrink-0 text-status-critical" />
          <span>
            <strong className="num">{q.data?.alerts.critical}</strong> alerta(s) crítico(s) aberto(s).
          </span>
          <Link to="/alerts?severity=critical" className="ml-auto font-semibold text-info-text underline-offset-4 hover:underline">
            Ver alertas críticos
          </Link>
        </p>
      )}
      {q.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" role="status" aria-busy="true" aria-label="Carregando indicadores">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.servers === 0 ? (
        <EmptyState
          title="Nenhum servidor monitorado"
          description="Cadastre servidores na página Servidores para ver indicadores aqui."
          action={
            <Link to="/servers" className="text-sm font-semibold text-info-text underline-offset-4 hover:underline">
              Ir para Servidores
            </Link>
          }
        />
      ) : (
        <DashboardGrid layout={layout} onLayout={update} onReset={reset} editing={editing} onDone={done} render={render} />
      )}
    </>
  )
}

import { useSearchParams } from 'react-router'
import { Cpu, LayoutGrid, Maximize2, Minimize2, Server, Table2 } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Button } from '@/components/ui/button'
import { formatClock, formatRelative } from '@/lib/format'
import { platformComponentLabel } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { REFRESH_MS, STALE_MS, useFullscreen, useNow, usePlatformStatus, useWallLayout } from './hooks'
import { PlatformHealthView } from './PlatformHealthView'
import { shown } from './platformState'
import { PlatformStateMark } from './PlatformStateMark'
import { ServersWall } from './ServersWall'

type View = 'servidores' | 'plataforma'

function UpdatedAt({ at, refreshedAt }: { at: string; refreshedAt: number }) {
  const now = useNow(1000)
  return (
    <>
      Atualizado às {formatClock(at)} ({formatRelative(new Date(refreshedAt).toISOString(), now)}); a tela se atualiza
      sozinha a cada {REFRESH_MS / 1000} s.
    </>
  )
}

/**
 * Monitoramento: a NOC wall of the infrastructure. By default
 * every server as a card, the most urgent first, refreshed at each
 * collection; the health of the monitoring platform itself is the second
 * view (?vista=plataforma). Both fit a wall in fullscreen.
 */
export function PlatformPage() {
  const [params, setParams] = useSearchParams()
  const view: View = params.get('vista') === 'plataforma' ? 'plataforma' : 'servidores'
  const now = useNow(5000)
  const [layout, setLayout] = useWallLayout()
  const screen = useFullscreen<HTMLDivElement>()
  // The platform state also guards the wall: a broken collector means old server data.
  const platform = usePlatformStatus()
  const platformStale = platform.data !== undefined && (platform.isError || now - platform.dataUpdatedAt > STALE_MS)
  const platformState = platform.data ? shown({ state: platform.data.state, reasons: [] }, platformStale).state : null
  const setView = (v: View) => setParams(v === 'plataforma' ? { vista: 'plataforma' } : {}, { replace: true })
  const broken = platform.data?.problems.filter((p) => !p.component.startsWith('channel.') && p.component !== 'fleet') ?? []

  return (
    <div
      ref={screen.ref}
      style={screen.active ? { zoom: screen.zoom } : undefined}
      className={cn('space-y-6', screen.active && 'overflow-y-auto bg-background p-6 lg:p-10')}
    >
      <PageHeader
        eyebrow="NOC"
        title="Monitoramento"
        description={
          view === 'servidores' ? (
            'Servidores do mais urgente ao mais tranquilo: críticos, indisponíveis, em atenção e normais, pela pressão de CPU, memória e disco. A ordem acompanha cada coleta.'
          ) : platform.data ? (
            <UpdatedAt at={platform.data.generated_at} refreshedAt={platform.dataUpdatedAt} />
          ) : (
            'Saúde da própria plataforma: API, banco, coletores, notificações e acesso.'
          )
        }
        actions={
          <>
            <SegmentedControl
              label="Visão"
              value={view}
              onChange={setView}
              options={[
                { value: 'servidores', label: 'Servidores', icon: Server },
                { value: 'plataforma', label: 'Plataforma', icon: Cpu },
              ]}
            />
            {view === 'servidores' && (
              <SegmentedControl
                label="Visualização dos servidores"
                value={layout}
                onChange={setLayout}
                iconOnly
                options={[
                  { value: 'grid', label: 'Grade', icon: LayoutGrid },
                  { value: 'table', label: 'Tabela', icon: Table2 },
                ]}
              />
            )}
            {screen.supported && (
              <Button variant="outline" onClick={screen.toggle}>
                {screen.active ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
                {screen.active ? 'Sair da tela cheia' : 'Tela cheia'}
              </Button>
            )}
          </>
        }
      />

      {view === 'servidores' && platformState && platformState !== 'normal' && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-card px-4 py-3 text-sm">
          <span className="font-semibold">Plataforma de monitoramento:</span>
          <PlatformStateMark state={platformState} />
          <span className="text-muted-foreground">
            {broken.length > 0 ? `${broken.map((p) => platformComponentLabel(p.component)).join(', ')}. ` : ''}
            Os dados dos servidores podem estar desatualizados.
          </span>
          <Button variant="link" size="sm" className="h-auto px-0" onClick={() => setView('plataforma')}>
            Ver a saúde da plataforma
          </Button>
        </div>
      )}

      {view === 'servidores' ? <ServersWall now={now} layout={layout} /> : <PlatformHealthView q={platform} now={now} />}
    </div>
  )
}

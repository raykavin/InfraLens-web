import { Link } from 'react-router'
import { OctagonAlert, TriangleAlert } from 'lucide-react'
import type { Pressure } from '@/api/types'
import { SectionHead } from '@/components/SectionHead'
import { useThresholds } from '@/hooks/useThresholds'
import { formatPercent } from '@/lib/format'
import { toneBg, toneText, usageTone } from '@/lib/status'
import { cn } from '@/lib/utils'

const rows: { key: 'cpu' | 'memory' | 'disk'; label: string }[] = [
  { key: 'cpu', label: 'CPU' },
  { key: 'memory', label: 'Memória' },
  { key: 'disk', label: 'Disco' },
]

/** Top three servers per resource from each server's latest valid sample, with a bar and the value. */
export function PressureWidget({ pressure }: { pressure: Partial<Record<'cpu' | 'memory' | 'disk', Pressure[]>> }) {
  const { host } = useThresholds()
  return (
    <section aria-labelledby="pressure-title" className="panel flex h-full min-w-0 flex-col gap-3 rounded-xl p-5">
      <SectionHead id="pressure-title" eyebrow="Recursos" title="Maior pressão" subtitle="Três servidores por recurso, última amostra válida." />
      <dl className="space-y-3 text-sm">
        {rows.map(({ key, label }) => {
          const list = pressure[key] ?? []
          return (
            <div key={key}>
              <dt className="meta-label">{label}</dt>
              <dd className="mt-1">
                {list.length === 0 ? (
                  <span className="text-muted-foreground">Sem dados</span>
                ) : (
                  <ol className="space-y-1.5">
                    {list.map((p) => {
                      const tone = usageTone(p.value, host[key].warning, host[key].critical)
                      const Icon = tone === 'critical' ? OctagonAlert : TriangleAlert
                      return (
                        <li key={p.server_id} className="space-y-1">
                          <div className="flex items-baseline gap-2">
                            <Link to={`/servers/${p.server_id}`} className="min-w-0 truncate font-medium underline-offset-4 hover:underline">
                              {p.name}
                              {p.mount && <span className="num text-xs text-muted-foreground"> {p.mount}</span>}
                            </Link>
                            <span className="num ml-auto inline-flex items-center gap-1 font-semibold">
                              {(tone === 'warning' || tone === 'critical') && (
                                <Icon aria-label={tone === 'critical' ? 'crítico' : 'atenção'} className={cn('size-3.5', toneText[tone])} />
                              )}
                              {formatPercent(p.value)}
                            </span>
                          </div>
                          <div aria-hidden className="h-1 rounded-full bg-surface-3">
                            <div className={cn('h-full rounded-full', toneBg[tone])} style={{ width: `${Math.min(100, p.value)}%` }} />
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                )}
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

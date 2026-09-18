import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDateTime, formatNumber, formatTick } from '@/lib/format'
import { cn } from '@/lib/utils'

export type ChartSeries = {
  key: string
  label: string
  color: string
  format: (v: number | null) => string
  /** Row key holding the bucket maximum, shown in the tooltip. */
  maxKey?: string
}
/** One bucket: t = epoch ms; null values are gaps. attempts = 0 marks an empty bucket. */
export type ChartRow = Record<string, number | null> & { t: number }
export type ChartThreshold = { value: number; label: string; tone: 'warning' | 'critical' }
export type ChartSpan = { start: number; end: number; label: string }
export type ChartMarker = { t: number; label: string }

type Props = {
  title: string
  rows: ChartRow[]
  series: ChartSeries[]
  domain: [number, number]
  /** Range in seconds, to choose the time format of the axis. */
  range: number
  /** Y axis: 'percent' is fixed to 0-100; otherwise from 0 to the data max. */
  percent?: boolean
  tick?: (v: number) => string
  thresholds?: ChartThreshold[]
  spans?: ChartSpan[]
  markers?: ChartMarker[]
  /** Charts with the same syncId share the hover crosshair. */
  syncId?: string
  height?: string
}

/** A value with gaps on both sides draws no line segment, so it gets a dot instead of disappearing. */
const isolated = (rows: ChartRow[], key: string, i: number) =>
  rows[i]?.[key] != null && rows[i - 1]?.[key] == null && rows[i + 1]?.[key] == null

type DotProps = { cx?: number; cy?: number; index?: number }

// Axis labels in the UI face, muted; the grid is a solid hairline.
const axisTick = { fontFamily: 'var(--font-sans)', fontSize: 12, fill: 'var(--muted-foreground)' }

const toneStroke = { warning: 'var(--status-warning)', critical: 'var(--status-critical)' }

type TooltipProps = { active?: boolean; label?: number; payload?: { payload: ChartRow }[]; items: ChartSeries[] }

/** Time, then every visible series with its unit; values in text color, the swatch carries identity. */
function ChartTooltip({ active, label, payload, items }: TooltipProps) {
  if (!active || !payload?.length || label == null) return null
  const row = payload[0].payload
  return (
    <div className="rounded-lg border bg-popover/95 p-2.5 text-xs text-popover-foreground shadow-pop backdrop-blur">
      <p className="num mb-1 font-semibold">{formatDateTime(new Date(label).toISOString())}</p>
      {items.map((s) => (
        <p key={s.key} className="num flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-0.5 w-3" style={{ background: s.color }} />
          {s.label}: {s.format(row[s.key])}
          {s.maxKey && <span className="text-muted-foreground">(máx. {s.format(row[s.maxKey])})</span>}
        </p>
      ))}
      {row.attempts === 0 && <p className="text-muted-foreground">Sem coleta neste intervalo</p>}
    </div>
  )
}

/**
 * Line chart of a time window with selectable series. Missing buckets are
 * gaps; thresholds, incidents (bands) and reboots/restarts (markers) are
 * drawn on the same time axis and listed below in text.
 */
export function TimeSeriesChart(p: Props) {
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const visible = p.series.filter((s) => !hidden.has(s.key))
  const toggle = (key: string) =>
    setHidden((h) => {
      const next = new Set(h)
      if (next.has(key)) next.delete(key)
      else if (p.series.length - next.size > 1) next.add(key) // keep at least one series
      return next
    })
  const yTick = (v: number) => (p.percent ? `${v}%` : (p.tick ?? formatNumber)(v))

  return (
    <figure className="min-w-0 space-y-2">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold">{p.title}</span>
        {p.series.length > 1 && (
          <span role="group" aria-label={`Séries de ${p.title}`} className="flex flex-wrap gap-1">
            {p.series.map((s) => {
              const on = !hidden.has(s.key)
              const last = on && visible.length === 1
              return (
                <button
                  key={s.key}
                  type="button"
                  aria-pressed={on}
                  aria-disabled={last || undefined}
                  title={last ? 'Pelo menos uma série fica visível' : s.label}
                  onClick={() => toggle(s.key)}
                  className={cn(
                    'inline-flex min-h-6 max-w-full min-w-0 items-center gap-1.5 rounded-sm px-1.5 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    on ? 'text-foreground' : 'text-muted-foreground line-through',
                  )}
                >
                  <span aria-hidden className="inline-block h-0.5 w-3 shrink-0" style={{ background: on ? s.color : 'var(--border)' }} />
                  <span className="truncate">{s.label}</span>
                </button>
              )
            })}
          </span>
        )}
      </figcaption>
      <div
        className={cn('w-full', p.height ?? 'h-52')}
        role="img"
        aria-label={`Gráfico: ${p.title}. Os mesmos dados estão disponíveis na visão em tabela.`}
      >
        <LineChart
          responsive
          style={{ width: '100%', height: '100%' }}
          data={p.rows}
          syncId={p.syncId}
          margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={p.domain}
            tickFormatter={(v: number) => formatTick(new Date(v).toISOString(), p.range)}
            stroke="var(--border)"
            tick={axisTick}
            tickLine={false}
            minTickGap={40}
            allowDataOverflow
          />
          <YAxis
            domain={p.percent ? [0, 100] : [0, 'auto']}
            tickFormatter={yTick}
            stroke="var(--border)"
            tick={axisTick}
            tickLine={false}
            width={p.tick ? 76 : 44}
          />
          {p.spans?.map((s) => (
            <ReferenceArea
              key={`${s.start}-${s.end}`}
              x1={Math.max(s.start, p.domain[0])}
              x2={Math.min(s.end, p.domain[1])}
              fill="var(--status-critical)"
              fillOpacity={0.08}
              strokeOpacity={0}
              ifOverflow="hidden"
            />
          ))}
          {p.thresholds?.map((th) => (
            <ReferenceLine key={th.label} y={th.value} stroke={toneStroke[th.tone]} strokeDasharray="4 3" ifOverflow="extendDomain" />
          ))}
          {p.markers?.map((m) => (
            <ReferenceLine key={`${m.t}-${m.label}`} x={m.t} stroke="var(--muted-foreground)" strokeDasharray="2 2" ifOverflow="hidden" />
          ))}
          <Tooltip content={<ChartTooltip items={visible} />} isAnimationActive={false} />
          {visible.map((s) => (
            // Missing buckets stay null and break the line: no invented values.
            <Line
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              dot={({ cx, cy, index }: DotProps) =>
                cx != null && cy != null && index != null && isolated(p.rows, s.key, index) ? (
                  <circle key={`${s.key}-${index}`} cx={cx} cy={cy} r={2.5} fill={s.color} />
                ) : (
                  <g key={`${s.key}-${index}`} />
                )
              }
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </div>
      {(!!p.thresholds?.length || !!p.spans?.length || !!p.markers?.length) && (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {p.thresholds?.map((th) => (
            <span key={th.label} className="inline-flex items-center gap-1">
              <span aria-hidden className="inline-block w-3 border-t-2 border-dashed" style={{ borderColor: toneStroke[th.tone] }} />
              {th.label}
            </span>
          ))}
          {!!p.spans?.length && (
            <span className="inline-flex items-center gap-1">
              <span aria-hidden className="inline-block size-3 rounded-sm bg-status-critical/20" />
              {p.spans.length} incidente(s) no período
            </span>
          )}
          {!!p.markers?.length && (
            <span className="inline-flex items-center gap-1">
              <span aria-hidden className="inline-block h-3 border-l border-dashed border-muted-foreground" />
              {p.markers.map((m) => m.label).join(', ')}
            </span>
          )}
        </p>
      )}
    </figure>
  )
}

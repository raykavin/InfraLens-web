type Series = { label: string; color: string; values: (number | null)[] }

type Props = {
  series: Series[]
  /** Fixed top of the scale (100 for percentages); otherwise the data max. */
  max?: number
  label: string
  className?: string
}

const W = 120
const H = 28

/**
 * Tiny trend line in plain SVG (no chart library per card). Null values
 * break the line, so missing collections show as gaps, never as zero.
 */
export function Sparkline({ series, max, label, className }: Props) {
  const n = Math.max(0, ...series.map((s) => s.values.length))
  const top = max ?? Math.max(1, ...series.flatMap((s) => s.values.filter((v): v is number => v != null)))
  const x = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W)
  const y = (v: number) => H - 2 - (Math.min(v, top) / top) * (H - 4)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label} className={className}>
      <line x1="0" y1={H - 1} x2={W} y2={H - 1} stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      {series.map((s) =>
        segments(s.values).map((seg) =>
          seg.length === 1 ? (
            <circle key={`${s.label}-${seg[0]}`} cx={x(seg[0])} cy={y(s.values[seg[0]] ?? 0)} r="1.2" fill={s.color} />
          ) : (
            <polyline
              key={`${s.label}-${seg[0]}`}
              fill="none"
              stroke={s.color}
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
              points={seg.map((i) => `${x(i)},${y(s.values[i] ?? 0)}`).join(' ')}
            />
          ),
        ),
      )}
    </svg>
  )
}

/** Runs of consecutive non-null indexes. */
function segments(values: (number | null)[]): number[][] {
  const out: number[][] = []
  let cur: number[] = []
  values.forEach((v, i) => {
    if (v == null) {
      if (cur.length) out.push(cur)
      cur = []
    } else cur.push(i)
  })
  if (cur.length) out.push(cur)
  return out
}

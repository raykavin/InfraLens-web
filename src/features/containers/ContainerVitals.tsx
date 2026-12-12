import { Activity, Cpu, HeartPulse, MemoryStick, RotateCw } from 'lucide-react'
import type { ContainerDetail } from '@/api/types'
import { MetricBar } from '@/components/MetricBar'
import { useThresholds } from '@/hooks/useThresholds'
import { formatBytes, formatDateTime, formatNumber, formatPercent, formatRelative } from '@/lib/format'
import { ContainerStateBadge, HealthBadge } from './ContainerBadges'

function Tile({ icon: Icon, eyebrow, children }: { icon: typeof Cpu; eyebrow: string; children: React.ReactNode }) {
  return (
    <section aria-label={eyebrow} className="panel flex min-w-0 flex-col gap-2 rounded-xl p-4">
      <h2 className="eyebrow flex items-center gap-1.5">
        <Icon aria-hidden className="size-3.5" /> {eyebrow}
      </h2>
      {children}
    </section>
  )
}

/**
 * State, health, CPU, memory and restarts of a container at a glance.
 * Container CPU is per CPU (200% = two cores), so its bar is drawn against
 * the container's own capacity, never clipped at 100%; memory gets a
 * percentage only against an explicit limit.
 */
export function ContainerVitals({ c }: { c: ContainerDetail }) {
  const { docker } = useThresholds()
  const since = c.removed_at ?? (c.state === 'running' ? c.started_at : c.finished_at)
  // cpu_percent is per CPU (100 = one CPU) and cpu_capacity a CPU count, so their ratio is already the share in %
  const cpuShare = c.cpu_percent != null && c.cpu_capacity ? c.cpu_percent / c.cpu_capacity : null
  const explicitLimit = c.mem_limit_source === 'explicit'
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <Tile icon={Activity} eyebrow="Estado">
        <ContainerStateBadge c={c} className="text-base" />
        <p className="text-xs text-muted-foreground" title={formatDateTime(since)}>
          {since ? `desde ${formatRelative(since)}` : 'início desconhecido'}
          {c.state === 'exited' && c.exit_code != null && <span className="num"> · código {c.exit_code}</span>}
        </p>
      </Tile>
      <Tile icon={HeartPulse} eyebrow="Saúde (healthcheck)">
        <span className="text-base">
          <HealthBadge health={c.health} showNone />
        </span>
        <p className="text-xs text-muted-foreground">Independente do estado: um container em execução pode estar unhealthy.</p>
      </Tile>
      <Tile icon={Cpu} eyebrow="CPU">
        <p className="num text-2xl leading-none font-semibold">{formatPercent(c.cpu_percent)}</p>
        <MetricBar
          label={c.cpu_capacity != null ? `de ${formatPercent(c.cpu_capacity * 100)} possíveis` : 'capacidade desconhecida'}
          name="CPU em relação à capacidade do container"
          value={cpuShare}
          warning={docker.cpu.warning}
          critical={docker.cpu.critical}
        />
        <p className="text-xs text-muted-foreground">100% = 1 CPU · {c.cpu_limit != null ? `limite ${formatNumber(c.cpu_limit)} CPU` : 'sem limite'}</p>
      </Tile>
      <Tile icon={MemoryStick} eyebrow="Memória">
        <p className="num text-2xl leading-none font-semibold">{formatBytes(c.mem_used_bytes)}</p>
        {explicitLimit ? (
          <MetricBar
            label={`de ${formatBytes(c.mem_limit_bytes)} (limite)`}
            name="Memória em relação ao limite do container"
            value={c.mem_percent}
            warning={docker.memory.warning}
            critical={docker.memory.critical}
          />
        ) : (
          <p className="text-xs text-muted-foreground">Sem limite próprio (memória do host: {formatBytes(c.mem_limit_bytes)})</p>
        )}
      </Tile>
      <Tile icon={RotateCw} eyebrow="Reinícios">
        <p className="num text-2xl leading-none font-semibold">{c.restart_count}</p>
        <p className="text-xs text-muted-foreground">Contador do Docker · política {c.restart_policy || '—'}</p>
      </Tile>
    </div>
  )
}

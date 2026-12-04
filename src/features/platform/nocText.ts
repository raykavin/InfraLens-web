// How the NOC wall puts a server's situation in words, shared by its cards
// and its table.
import { formatPercent, formatRelative, unavailable } from '@/lib/format'
import type { NocReason } from './noc'

const resourceLabel = { cpu: 'CPU', memory: 'Memória', disk: 'Disco' } as const

/** A short "how long ago" for the card's narrow footer (e.g. "há 40 s"). */
export function ago(iso: string | null, now: number): string {
  if (!iso) return unavailable
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 60) return `há ${s} s`
  if (s < 3600) return `há ${Math.floor(s / 60)} min`
  return formatRelative(iso, now)
}

/** One reason in words, e.g. "Disco 91,2%" (the state mark and the bar say how bad). */
export function reasonText(r: NocReason): string {
  switch (r.kind) {
    case 'resource':
      return `${resourceLabel[r.resource]} ${formatPercent(r.value)}`
    case 'alerts':
      return r.level === 'critical'
        ? `${r.count} ${r.count === 1 ? 'alerta crítico' : 'alertas críticos'}`
        : `${r.count} ${r.count === 1 ? 'alerta de atenção' : 'alertas de atenção'}`
    case 'stale':
      return 'Sem coleta recente: leituras antigas'
    case 'state':
      return {
        unreachable: 'Sem resposta do servidor',
        auth_error: 'Erro de autenticação ou configuração',
        degraded: 'Coleta parcial',
        pending: 'Aguardando a primeira coleta',
        disabled: 'Monitoramento pausado',
      }[r.state]
  }
}

/** The first two reasons, and how many more there are (e.g. "Disco 92%; 1 alerta crítico (+1)"). */
export function reasonsText(reasons: NocReason[]): string {
  const more = reasons.length > 2 ? ` (+${reasons.length - 2})` : ''
  return reasons.slice(0, 2).map(reasonText).join('; ') + more
}

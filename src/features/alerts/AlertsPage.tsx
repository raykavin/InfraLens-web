import { useSearchParams } from 'react-router'
import { PageHeader } from '@/components/PageHeader'
import { AlertDetailDialog } from './AlertDetailDialog'
import { AlertsTable } from './AlertsTable'

// Query parameter that opens one alert's details (backend notification.AlertLink, used by push).
const ALERT_PARAM = 'alerta'

export function AlertsPage() {
  const [params, setParams] = useSearchParams()
  const linked = Number(params.get(ALERT_PARAM))
  const alertId = Number.isSafeInteger(linked) && linked > 0 ? linked : null
  return (
    <>
      <PageHeader
        eyebrow="Monitoramento"
        title="Alertas"
        description="Um alerta abre após leituras consecutivas acima do limite e só é resolvido quando o valor cai abaixo do limite menos a histerese."
      />
      <section aria-label="Lista de alertas" className="panel rounded-xl p-5">
        <AlertsTable initialSeverity={params.get('severity') ?? undefined} />
      </section>
      {alertId !== null && (
        <AlertDetailDialog
          key={alertId}
          id={alertId}
          open
          onOpenChange={(open) => {
            if (open) return
            setParams(
              (p) => {
                p.delete(ALERT_PARAM)
                return p
              },
              { replace: true },
            )
          }}
        />
      )}
    </>
  )
}

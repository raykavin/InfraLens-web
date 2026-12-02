import { BellOff, BellRing, Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/api/client'
import type { PushDevice } from '@/api/types'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { SectionHead } from '@/components/SectionHead'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { usePersistentState } from '@/hooks/usePersistentState'
import { formatDateTime } from '@/lib/format'
import { sendErrorLabel } from '@/lib/labels'
import { badgeClass } from '@/lib/status'
import {
  PERMISSION_NOT_GRANTED,
  PUSH_UNSUPPORTED,
  pushUnsupported,
  useEnablePush,
  useLocalPush,
  usePushStatus,
  useRevokePush,
  useTestPush,
} from './push'
import { SyncStatus } from './SyncStatus'

const unsupportedText = {
  insecure: 'As notificações push exigem conexão segura. Acesse a plataforma por um endereço https:// para ativá-las.',
  unsupported:
    'Este navegador não oferece notificações push. Use uma versão recente do Chrome, Edge, Firefox ou Safari; no iPhone e no iPad, elas ainda não estão disponíveis.',
}

function enableError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.hasCode('ERR_TOO_MANY_DEVICES')) return 'Você atingiu o limite de navegadores. Revogue um deles antes de ativar este.'
    if (err.hasCode('ERR_PUSH_DISABLED')) return 'As notificações push foram desligadas na plataforma. Recarregue a página.'
    if (err.status === 400) return 'A plataforma não aceitou a inscrição deste navegador. Tente de novo ou use outro navegador.'
    return errorMessage(err)
  }
  // A refusal shows the blocked state instead; this is the prompt closed without an answer.
  if (err instanceof Error && err.message === PERMISSION_NOT_GRANTED) {
    return 'A permissão não foi concedida. Para receber notificações, clique em Ativar e permita.'
  }
  if (err instanceof Error && err.message === PUSH_UNSUPPORTED) return unsupportedText.unsupported
  return 'Não foi possível ativar as notificações neste navegador. Tente de novo.'
}

// Read by the API at every delivery (notification.PrefPushMinSeverity, PrefPushRecoveries).
const pushSeverities = ['warning', 'critical'] as const
const pushRecoveries = ['on', 'off'] as const

/** What the user wants from the alerts rules send them, in every browser. */
function PushPreferences() {
  const [severity, setSeverity] = usePersistentState('notifications.push.min_severity', 'warning', pushSeverities)
  const [recoveries, setRecoveries] = usePersistentState('notifications.push.recoveries', 'on', pushRecoveries)
  return (
    <div className="space-y-3 border-t pt-4">
      <div>
        <p className="text-sm font-medium">O que receber</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Vale para todos os seus navegadores. As regras de notificação definem quais alertas chegam a você; aqui você escolhe quais deles
          quer receber.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <SegmentedControl
          label="Severidade das notificações push"
          value={severity}
          onChange={setSeverity}
          options={[
            { value: 'warning', label: 'Alerta e crítico' },
            { value: 'critical', label: 'Só crítico' },
          ]}
        />
        <SegmentedControl
          label="Recuperações por push"
          value={recoveries}
          onChange={setRecoveries}
          options={[
            { value: 'on', label: 'Com recuperações' },
            { value: 'off', label: 'Só problemas' },
          ]}
        />
      </div>
      {/* Saved like the other preferences; the page's first status announces the change. */}
      <SyncStatus live={false} />
    </div>
  )
}

function lastResult(d: PushDevice): string {
  const failed = d.last_failure_at && (!d.last_success_at || Date.parse(d.last_failure_at) > Date.parse(d.last_success_at))
  if (failed) return `Última falha em ${formatDateTime(d.last_failure_at)}${d.last_error ? `: ${sendErrorLabel(d.last_error)}` : ''}`
  if (d.last_success_at) return `Último envio aceito em ${formatDateTime(d.last_success_at)}`
  return 'Nenhum envio ainda'
}

/** The signed-in user's push (Firebase Cloud Messaging): this browser's opt-in and every device they enabled. */
export function PushDevices() {
  const support = pushUnsupported()
  const status = usePushStatus()
  const local = useLocalPush(!support)
  const enable = useEnablePush()
  const revoke = useRevokePush()
  const test = useTestPush()
  const devices = status.data?.devices ?? []
  const here = local.data ? devices.find((d) => d.token_sha256 === local.data) : undefined
  const firebase = status.data?.firebase ?? null
  const denied = !support && Notification.permission === 'denied'

  const runTest = (d: PushDevice) =>
    test.mutate(d.id, {
      onSuccess: (r) => {
        if (r.outcome === 'accepted') toast.success('Notificação de teste enviada; ela deve aparecer em instantes.')
        else if (r.removed) toast.error('O registro desse navegador expirou e foi removido. Ative de novo nele.')
        else toast.error(`O serviço de push não aceitou o envio: ${r.error ? sendErrorLabel(r.error) : `HTTP ${r.status}`}`)
      },
      onError: (e) => toast.error(errorMessage(e)),
    })
  const revokeDevice = (d: PushDevice, isHere: boolean) =>
    revoke.mutate(
      { id: d.id, here: isHere },
      {
        onSuccess: () => toast.success(isHere ? 'Notificações desativadas neste navegador' : 'Navegador revogado'),
        onError: (e) => toast.error(errorMessage(e)),
      },
    )

  return (
    <section aria-labelledby="push-title" className="panel space-y-4 rounded-xl p-5">
      <SectionHead
        id="push-title"
        eyebrow="Push"
        title="Notificações no navegador"
        subtitle="Avisos da plataforma neste dispositivo, mesmo com a aba fechada. Só você ativa, em cada navegador, e pode revogar quando quiser."
      />
      {status.isPending ? (
        <LoadingState rows={2} />
      ) : status.isError ? (
        <ErrorState error={status.error} onRetry={() => void status.refetch()} />
      ) : (
        <>
          <div className="space-y-3 rounded-lg border bg-surface-2/40 p-4">
            <p className="meta-label">Este navegador</p>
            {!firebase ? (
              <p className="text-sm">
                As notificações push não estão configuradas nesta plataforma. Peça a um administrador para configurar o Firebase.
              </p>
            ) : support ? (
              <p className="text-sm">{unsupportedText[support]}</p>
            ) : here ? (
              <>
                <p className="flex items-center gap-2 text-sm">
                  <BellRing aria-hidden className="size-4 shrink-0 text-status-good" /> Notificações ativadas neste navegador.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => runTest(here)} disabled={test.isPending}>
                    <Send aria-hidden /> Enviar teste
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => revokeDevice(here, true)} disabled={revoke.isPending}>
                    <BellOff aria-hidden /> Desativar neste navegador
                  </Button>
                </div>
              </>
            ) : denied ? (
              <p className="text-sm">
                As notificações estão bloqueadas para este site. Libere-as nas configurações do navegador e recarregue a página.
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Desativadas neste navegador. Ao ativar, o navegador pede a sua permissão.</p>
                <Button
                  onClick={() => enable.mutate(firebase, { onSuccess: () => toast.success('Notificações ativadas neste navegador') })}
                  disabled={enable.isPending || local.isPending}
                >
                  <BellRing aria-hidden /> {enable.isPending ? 'Ativando…' : 'Ativar neste navegador'}
                </Button>
              </>
            )}
            {enable.isError && !denied && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{enableError(enable.error)}</AlertDescription>
              </Alert>
            )}
          </div>
          {devices.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum navegador com notificações ativadas.</p>
          ) : (
            <ul aria-label="Navegadores com notificações" className="divide-y rounded-lg border">
              {devices.map((d) => {
                const isHere = d.id === here?.id
                const name = d.label || 'Navegador'
                return (
                  <li key={d.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-0.5">
                      <p className="flex flex-wrap items-center gap-2 font-medium">
                        <span className="break-words">{name}</span>
                        {isHere && <span className={badgeClass}>Este navegador</span>}
                      </p>
                      <p className="text-xs break-words text-muted-foreground">
                        Ativado em {formatDateTime(d.created_at)}
                      </p>
                      <p className="text-xs break-words text-muted-foreground">{lastResult(d)}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button variant="outline" size="sm" aria-label={`Testar ${name}`} onClick={() => runTest(d)} disabled={test.isPending}>
                        <Send aria-hidden /> Testar
                      </Button>
                      <ConfirmDialog
                        title={`Revogar ${name}?`}
                        description="Esse navegador deixa de receber as notificações da plataforma. Para voltar a recebê-las, ative de novo nele."
                        confirmLabel="Revogar"
                        destructive
                        onConfirm={() => revokeDevice(d, isHere)}
                        trigger={
                          <Button variant="outline" size="sm" aria-label={`Revogar ${name}`} disabled={revoke.isPending}>
                            <Trash2 aria-hidden /> Revogar
                          </Button>
                        }
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <PushPreferences />
          <p className="text-xs text-muted-foreground">
            Com a plataforma aberta e visível, os avisos aparecem na própria página, com o servidor e a mensagem do alerta; com ela
            fechada ou em segundo plano, chegam como notificação do navegador, só com um aviso genérico e botões para abrir o alerta ou
            o servidor. Ao sair da plataforma, este navegador deixa de recebê-las.
          </p>
        </>
      )}
    </section>
  )
}

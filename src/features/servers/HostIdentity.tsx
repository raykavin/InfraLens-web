import { ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import type { Server } from '@/api/types'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/format'
import { useCan } from '@/features/auth/hooks'
import { useScanHostKey, useTrustHostKey } from './hooks'

function Fingerprint({ value }: { value: string }) {
  return <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs break-all">{value}</code>
}

/**
 * Host identity review: an unknown host must be confirmed by fingerprint
 * before any authenticated connection; a changed key blocks the server
 * until someone reviews and accepts the new one here.
 */
export function HostIdentity({ server }: { server: Server }) {
  const scan = useScanHostKey()
  const trust = useTrustHostKey()
  const check = scan.data
  const trusted = server.host_key_status === 'trusted'
  const can = useCan()

  const confirm = (fingerprint: string) =>
    trust.mutate(
      { id: server.id, fingerprint },
      {
        onSuccess: () => {
          scan.reset()
          toast.success('Identidade do host confirmada')
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    )

  return (
    <div className="space-y-3">
      {trusted ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <ShieldCheck aria-hidden className="size-4 text-status-good" />
          <span className="font-medium">Identidade confirmada</span>
          <Fingerprint value={server.host_key_fingerprint} />
          <span className="text-muted-foreground">em {formatDateTime(server.host_key_verified_at)}</span>
        </p>
      ) : server.host_key_status === 'mismatch' ? (
        <Alert variant="destructive">
          <ShieldAlert aria-hidden />
          <AlertTitle>A identidade do host mudou: conexões bloqueadas</AlertTitle>
          <AlertDescription className="space-y-1">
            <p>
              Esperada: <Fingerprint value={server.host_key_fingerprint} />
            </p>
            {server.pending_host_key_fingerprint && (
              <p>
                Apresentada: <Fingerprint value={server.pending_host_key_fingerprint} />
              </p>
            )}
            <p>
              Pode ser uma reinstalação legítima ou uma interceptação. Confirme a nova chave com o administrador do servidor
              (por exemplo, <code>ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub</code>) antes de aceitar.
            </p>
          </AlertDescription>
        </Alert>
      ) : (
        <p className="flex items-center gap-2 text-sm">
          <ShieldQuestion aria-hidden className="size-4 text-status-warning" />
          <span className="font-medium">Identidade ainda não confirmada.</span>
          <span className="text-muted-foreground">Nenhuma conexão autenticada é feita até a confirmação.</span>
        </p>
      )}

      {!trusted && can('servers:write') && (
        <div className="space-y-3">
          <Button variant="outline" size="sm" disabled={scan.isPending} onClick={() => scan.mutate(server.id)}>
            {scan.isPending ? 'Consultando…' : 'Consultar chave do host'}
          </Button>
          {scan.isError && <p className="text-sm text-destructive" role="alert">{errorMessage(scan.error)}</p>}
          {check && (
            <div className="space-y-2 rounded-md border p-3 text-sm" aria-live="polite">
              <p>
                O host apresentou a chave <strong>{check.presented_algorithm}</strong> com a impressão digital:
              </p>
              <Fingerprint value={check.presented_fingerprint} />
              <p className="text-muted-foreground">Compare com a impressão digital obtida diretamente no servidor.</p>
              <ConfirmDialog
                title="Confirmar identidade do host?"
                description={
                  <>
                    <p>
                      A chave <Fingerprint value={check.presented_fingerprint} /> passará a ser a única aceita para{' '}
                      {server.host}:{server.port}.
                    </p>
                    <p>Confirme somente se a impressão digital confere com a do servidor.</p>
                  </>
                }
                confirmLabel="Confirmar identidade"
                onConfirm={() => confirm(check.presented_fingerprint)}
                trigger={
                  <Button size="sm" disabled={trust.isPending}>
                    A impressão digital confere
                  </Button>
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

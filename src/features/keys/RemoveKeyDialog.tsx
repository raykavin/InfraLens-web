import type { ReactNode } from 'react'
import { errorMessage } from '@/api/client'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useKeyOperation, useStartKeyOperation } from './hooks'
import { KeyOperationProgress } from './KeyOperationProgress'

type Props = { serverId: number; serverName: string; credentialId: number; remoteUser: string; trigger: ReactNode }

function Body({ serverId, serverName, credentialId, remoteUser }: Omit<Props, 'trigger'>) {
  const start = useStartKeyOperation()
  const op = useKeyOperation(start.data?.id)
  if (start.data) {
    if (op.isError) return <ErrorState error={op.error} />
    return op.data ? <KeyOperationProgress op={op.data} /> : <LoadingState rows={2} />
  }
  return (
    <div className="space-y-4">
      <p className="text-sm">
        A chave será removida de <code>~{remoteUser}/.ssh/authorized_keys</code> em <strong>{serverName}</strong>, usando a credencial de
        monitoramento atual do servidor. A plataforma recusa remover a chave que ela própria usa para monitorar.
      </p>
      {start.isError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{errorMessage(start.error)}</AlertDescription>
        </Alert>
      )}
      <DialogFooter>
        <Button
          variant="destructive"
          disabled={start.isPending}
          onClick={() => start.mutate({ kind: 'remove', body: { server_id: serverId, credential_id: credentialId, remote_user: remoteUser } })}
        >
          {start.isPending ? 'Iniciando…' : 'Remover chave'}
        </Button>
      </DialogFooter>
    </div>
  )
}

export function RemoveKeyDialog({ trigger, ...rest }: Props) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remover chave do servidor</DialogTitle>
          <DialogDescription>Outras entradas de authorized_keys são preservadas.</DialogDescription>
        </DialogHeader>
        <Body {...rest} />
      </DialogContent>
    </Dialog>
  )
}

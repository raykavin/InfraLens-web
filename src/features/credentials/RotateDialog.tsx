import { Link } from 'react-router'
import { RefreshCw } from 'lucide-react'
import { errorMessage } from '@/api/client'
import type { Credential } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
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
import { useKeyOperation } from '@/features/keys/hooks'
import { KeyOperationProgress } from '@/features/keys/KeyOperationProgress'
import { useRotateCredential } from './hooks'

function LiveOperation({ id }: { id: string }) {
  const op = useKeyOperation(id)
  return op.data ? <KeyOperationProgress op={op.data} /> : null
}

function Body({ credential }: { credential: Credential }) {
  const rotate = useRotateCredential()
  const r = rotate.data
  if (r) {
    return (
      <div className="space-y-4">
        <p className="text-sm">
          Nova credencial:{' '}
          <Link to={`/credentials/${r.credential.id}`} className="font-medium underline-offset-4 hover:underline">
            {r.credential.name}
          </Link>
          . Cada servidor passa a usá-la somente depois que a nova chave é validada; nos que falharem, a chave antiga continua em uso.
        </p>
        {r.operations.length === 0 && r.skipped.length === 0 && (
          <EmptyState title="Nenhum servidor usa esta credencial" description="A nova chave foi gerada sem instalações." />
        )}
        <ul className="space-y-4">
          {r.operations.map((op) => (
            <li key={op.id} className="rounded-md border p-3">
              <LiveOperation id={op.id} />
            </li>
          ))}
        </ul>
        {r.skipped.length > 0 && (
          <div className="text-sm">
            <p className="font-medium">Servidores ignorados</p>
            <ul className="list-inside list-disc text-muted-foreground">
              {r.skipped.map((s) => (
                <li key={s.server_id}>
                  {s.name}: {s.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <p className="text-sm">
        Um novo par Ed25519 é gerado e instalado em cada servidor que usa <strong>{credential.name}</strong>, autenticando com a chave atual. A
        chave antiga não é removida dos servidores; remova-a depois de confirmar que a nova funciona.
      </p>
      {rotate.isError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{errorMessage(rotate.error)}</AlertDescription>
        </Alert>
      )}
      <DialogFooter>
        <Button disabled={rotate.isPending} onClick={() => rotate.mutate(credential.id)}>
          {rotate.isPending ? 'Iniciando…' : 'Rotacionar'}
        </Button>
      </DialogFooter>
    </div>
  )
}

export function RotateDialog({ credential }: { credential: Credential }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={credential.status !== 'active'}>
          <RefreshCw aria-hidden /> Rotacionar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Rotacionar credencial</DialogTitle>
          <DialogDescription>O acesso antigo é mantido até a nova chave ser validada em cada servidor.</DialogDescription>
        </DialogHeader>
        <Body credential={credential} />
      </DialogContent>
    </Dialog>
  )
}

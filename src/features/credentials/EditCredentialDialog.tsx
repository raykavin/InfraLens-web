import { useState, type FormEvent } from 'react'
import { Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/api/client'
import type { Credential } from '@/api/types'
import { FormField } from '@/components/FormField'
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
import { Input } from '@/components/ui/input'
import { useUpdateCredential } from './hooks'

function EditForm({ credential, onDone }: { credential: Credential; onDone: () => void }) {
  const [name, setName] = useState(credential.name)
  const [description, setDescription] = useState(credential.description)
  const upd = useUpdateCredential()
  const fields = upd.error instanceof ApiError ? upd.error.fieldErrors() : {}
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (upd.isPending) return
    upd.mutate(
      { id: credential.id, name, description },
      {
        onSuccess: () => {
          toast.success('Credencial atualizada')
          onDone()
        },
      },
    )
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {upd.isError && Object.keys(fields).length === 0 && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{errorMessage(upd.error)}</AlertDescription>
        </Alert>
      )}
      <FormField id="cred-name" label="Nome" error={fields.name}>
        <Input maxLength={100} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
      </FormField>
      <FormField id="cred-desc" label="Descrição" error={fields.description}>
        <Input maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} autoComplete="off" />
      </FormField>
      <DialogFooter>
        <Button type="submit" disabled={upd.isPending || !name.trim()}>
          {upd.isPending ? 'Salvando…' : 'Salvar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function EditCredentialDialog({ credential }: { credential: Credential }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Pencil aria-hidden /> Editar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar credencial</DialogTitle>
          <DialogDescription>A chave não muda; para trocar a chave, use a rotação.</DialogDescription>
        </DialogHeader>
        <EditForm credential={credential} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

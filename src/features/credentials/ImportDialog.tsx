import { useState, type FormEvent } from 'react'
import { Upload } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/api/client'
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
import { Textarea } from '@/components/ui/textarea'
import { useImportCredential } from './hooks'

/** Secrets live only in this component; it unmounts when the dialog closes. */
function ImportForm({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [privateKey, setPrivateKey] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const imp = useImportCredential()
  const fields = imp.error instanceof ApiError ? imp.error.fieldErrors() : {}
  const general = imp.error instanceof ApiError ? imp.error.generalMessages() : imp.error ? [errorMessage(imp.error)] : []

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (imp.isPending) return
    imp.mutate(
      { name, description, private_key: privateKey, passphrase },
      {
        onSuccess: () => {
          toast.success('Chave importada')
          onDone()
        },
      },
    )
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {general.length > 0 && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{general.join(' ')}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="imp-name" label="Nome" error={fields.name}>
          <Input maxLength={100} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </FormField>
        <FormField id="imp-desc" label="Descrição" error={fields.description}>
          <Input maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} autoComplete="off" />
        </FormField>
      </div>
      <FormField id="imp-key" label="Chave privada (OpenSSH ou PEM)" error={fields.private_key}>
        <Textarea
          rows={6}
          maxLength={16384}
          value={privateKey}
          onChange={(e) => setPrivateKey(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          className="font-mono text-xs"
        />
      </FormField>
      <div className="space-y-1.5">
        <label htmlFor="imp-file" className="text-sm font-medium">
          Ou carregue o arquivo
        </label>
        <Input id="imp-file" type="file" onChange={(e) => void e.target.files?.[0]?.text().then(setPrivateKey)} />
      </div>
      <FormField id="imp-pass" label="Passphrase (se a chave for protegida)" error={fields.passphrase} hint="Usada só para abrir a chave nesta importação; não é armazenada.">
        <Input type="password" maxLength={1024} value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoComplete="off" />
      </FormField>
      <DialogFooter>
        <Button type="submit" disabled={imp.isPending || !name.trim() || !privateKey.trim()}>
          {imp.isPending ? 'Importando…' : 'Importar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function ImportDialog() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload aria-hidden /> Importar chave
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar chave existente</DialogTitle>
          <DialogDescription>
            A chave privada é criptografada no armazenamento e nunca volta para o navegador. Somente a chave pública é exibida.
          </DialogDescription>
        </DialogHeader>
        <ImportForm onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/api/client'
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
import { FormField } from '@/components/FormField'
import { Input } from '@/components/ui/input'
import { useGenerateCredentials } from './hooks'

type Item = { name: string; description: string }
const MAX_ITEMS = 20

function GenerateForm({ onDone }: { onDone: () => void }) {
  const [items, setItems] = useState<Item[]>([{ name: '', description: '' }])
  const gen = useGenerateCredentials()
  const fields = gen.error instanceof ApiError ? gen.error.fieldErrors() : {}
  const general = gen.error instanceof ApiError ? gen.error.generalMessages() : gen.error ? [errorMessage(gen.error)] : []
  const update = (i: number, patch: Partial<Item>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (gen.isPending) return
    gen.mutate(items, {
      onSuccess: (created) => {
        toast.success(created.length === 1 ? 'Par de chaves gerado' : `${created.length} pares de chaves gerados`)
        onDone()
      },
    })
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {general.length > 0 && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{general.join(' ')}</AlertDescription>
        </Alert>
      )}
      <ol className="space-y-3">
        {items.map((it, i) => (
          <li key={i} className="grid gap-2 rounded-md border p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
            <FormField id={`gen-name-${i}`} label={`Nome da chave ${i + 1}`} error={fields[`items[${i}].name`]}>
              <Input maxLength={100} value={it.name} onChange={(e) => update(i, { name: e.target.value })} autoComplete="off" />
            </FormField>
            <FormField id={`gen-desc-${i}`} label="Descrição" error={fields[`items[${i}].description`]}>
              <Input maxLength={500} value={it.description} onChange={(e) => update(i, { description: e.target.value })} autoComplete="off" />
            </FormField>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="sm:mt-6"
              aria-label={`Remover chave ${i + 1}`}
              disabled={items.length === 1}
              onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}
            >
              <Trash2 aria-hidden />
            </Button>
          </li>
        ))}
      </ol>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={items.length >= MAX_ITEMS}
        onClick={() => setItems((xs) => [...xs, { name: '', description: '' }])}
      >
        <Plus aria-hidden /> Adicionar outra
      </Button>
      <DialogFooter>
        <Button type="submit" disabled={gen.isPending || items.some((x) => !x.name.trim())}>
          {gen.isPending ? 'Gerando…' : items.length === 1 ? 'Gerar par de chaves' : `Gerar ${items.length} pares`}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function GenerateDialog() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden /> Gerar chaves
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Gerar pares de chaves Ed25519</DialogTitle>
          <DialogDescription>
            A chave privada é gerada e criptografada no servidor da plataforma; ela nunca é exibida nem pode ser baixada.
          </DialogDescription>
        </DialogHeader>
        <GenerateForm onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

import { useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/api/client'
import type { CredentialRef, Server, ServerInput } from '@/api/types'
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
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useCredentials } from '@/features/credentials/hooks'
import { DEFAULT_SSH_PORT } from '@/lib/constants'
import { useSaveServer } from './hooks'

const NONE = 'none'

function initial(s?: Server): ServerInput {
  return {
    name: s?.name ?? '',
    description: s?.description ?? '',
    host: s?.host ?? '',
    port: s?.port ?? DEFAULT_SSH_PORT,
    username: s?.username ?? '',
    credential_id: s?.credential_id ?? null,
    tags: s?.tags ?? [],
    monitoring_enabled: s?.monitoring_enabled ?? true,
  }
}

function ServerForm({ server, onDone }: { server?: Server; onDone: (s: Server) => void }) {
  const [form, setForm] = useState(initial(server))
  const [tags, setTags] = useState(form.tags.join(', '))
  const [port, setPort] = useState(String(form.port))
  const save = useSaveServer()
  const creds = useCredentials({ status: 'active', page: { page: 1, per_page: 100 } })
  const err = save.error instanceof ApiError ? save.error : undefined
  const fields = err?.fieldErrors() ?? {}
  const general = save.error ? (err ? err.generalMessages() : [errorMessage(save.error)]) : []
  const set = <K extends keyof ServerInput>(k: K, v: ServerInput[K]) => setForm((f) => ({ ...f, [k]: v }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (save.isPending) return
    const body: ServerInput = {
      ...form,
      port: Number(port) || 0,
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    }
    save.mutate(
      { id: server?.id, body },
      {
        onSuccess: (s) => {
          toast.success(server ? 'Servidor atualizado' : 'Servidor cadastrado')
          onDone(s)
        },
      },
    )
  }

  // A credential that is disabled still shows as the current selection.
  const options: CredentialRef[] = [...(creds.data?.data ?? [])]
  const current = server?.credential
  if (current && !options.some((c) => c.id === current.id)) options.unshift(current)

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {general.length > 0 && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{general.join(' ')}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="srv-name" label="Nome" error={fields.name}>
          <Input required maxLength={100} value={form.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" />
        </FormField>
        <FormField id="srv-host" label="Host ou IP" error={fields.host}>
          <Input required maxLength={253} value={form.host} onChange={(e) => set('host', e.target.value)} autoComplete="off" spellCheck={false} />
        </FormField>
        <FormField id="srv-port" label="Porta SSH" error={fields.port}>
          <Input type="number" inputMode="numeric" min={1} max={65535} value={port} onChange={(e) => setPort(e.target.value)} />
        </FormField>
        <FormField id="srv-user" label="Usuário de monitoramento" error={fields.username} hint="Usuário sem privilégios; root não é necessário.">
          <Input required maxLength={32} value={form.username} onChange={(e) => set('username', e.target.value)} autoComplete="off" spellCheck={false} />
        </FormField>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="srv-cred">Credencial SSH</Label>
        <Select
          value={form.credential_id ? String(form.credential_id) : NONE}
          onValueChange={(v) => set('credential_id', v === NONE ? null : Number(v))}
        >
          <SelectTrigger id="srv-cred" className="w-full" aria-invalid={fields.credential_id ? true : undefined} aria-describedby={fields.credential_id ? 'srv-cred-error' : undefined}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>Nenhuma (associar depois)</SelectItem>
            {options.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                {c.name} · {c.fingerprint.slice(0, 19)}…
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {fields.credential_id && (
          <p id="srv-cred-error" className="text-sm text-destructive">
            {fields.credential_id}
          </p>
        )}
      </div>
      <FormField id="srv-tags" label="Tags" error={fields.tags} hint="Separadas por vírgula, por exemplo: producao, banco">
        <Input value={tags} onChange={(e) => setTags(e.target.value)} autoComplete="off" />
      </FormField>
      <FormField id="srv-desc" label="Descrição" error={fields.description}>
        <Textarea rows={2} maxLength={500} value={form.description} onChange={(e) => set('description', e.target.value)} />
      </FormField>
      <div className="flex items-center gap-2">
        <Switch id="srv-mon" checked={form.monitoring_enabled} onCheckedChange={(v) => set('monitoring_enabled', v)} />
        <Label htmlFor="srv-mon">Monitoramento ativado</Label>
      </div>
      <DialogFooter>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

type Props = { server?: Server; trigger: ReactNode; onSaved?: (s: Server) => void }

export function ServerFormDialog({ server, trigger, onSaved }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{server ? 'Editar servidor' : 'Novo servidor'}</DialogTitle>
          <DialogDescription>
            Cadastrar não conecta ao servidor. Confirme a identidade do host e teste a conexão na página do servidor.
          </DialogDescription>
        </DialogHeader>
        <ServerForm
          server={server}
          onDone={(s) => {
            setOpen(false)
            onSaved?.(s)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Plus, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/api/client'
import type { Webhook, WebhookPolicy, WebhookRequest } from '@/api/types'
import { CopyButton } from '@/components/CopyButton'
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
import { Switch } from '@/components/ui/switch'
import { useSaveWebhook } from './hooks'

/** original: the stored header's name, '' for a new row. */
type HeaderRow = { key: number; name: string; value: string; original: string }

/** While a stored header keeps its name (case-insensitive, as the API compares), an empty value keeps the stored one. */
const keepsValue = (h: HeaderRow) => h.original !== '' && h.name.trim().toLowerCase() === h.original.toLowerCase()

let rowKey = 0

/** 32 random bytes in base64url: printable ASCII without spaces, as the API requires. */
function newSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function urlHint(url: string, policy?: WebhookPolicy): string {
  const nets = policy?.private_networks ?? []
  const where = nets.length
    ? `Endereços privados só nas redes liberadas: ${nets.join(', ')}.`
    : 'Somente endereços públicos: nenhuma rede privada está liberada.'
  const plain = /^http:\/\//i.test(url.trim()) ? ' Sem HTTPS, o conteúdo trafega sem criptografia.' : ''
  return `Redirecionamentos não são seguidos. ${where}${plain}`
}

function WebhookForm({ webhook, policy, onDone }: { webhook?: Webhook; policy?: WebhookPolicy; onDone: () => void }) {
  const maxTimeout = policy?.max_timeout_seconds
  const maxAttempts = policy?.max_attempts
  const maxHeaders = policy?.max_headers ?? 10
  const [form, setForm] = useState({
    name: webhook?.name ?? '',
    description: webhook?.description ?? '',
    url: webhook?.url ?? '',
    enabled: webhook?.enabled ?? true,
    timeout: String(webhook?.timeout_seconds ?? Math.min(5, maxTimeout ?? 5)),
    attempts: String(webhook?.max_attempts ?? Math.min(3, maxAttempts ?? 3)),
  })
  const [secret, setSecret] = useState('')
  const [headers, setHeaders] = useState<HeaderRow[]>(() =>
    (webhook?.header_names ?? []).map((name) => ({ key: rowKey++, name, value: '', original: name })),
  )
  const formRef = useRef<HTMLFormElement>(null)
  const save = useSaveWebhook()
  const err = save.error instanceof ApiError ? save.error : undefined
  const conflict = err?.hasCode('ERR_CONFLICT') ?? false
  const fields: Record<string, string> = { ...err?.fieldErrors(), ...(conflict && { name: 'Já existe um webhook com esse nome' }) }
  const general = save.isError && Object.keys(fields).length === 0 ? errorMessage(save.error) : ''
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))
  const setHeader = (key: number, patch: Partial<HeaderRow>) =>
    setHeaders((hs) => hs.map((h) => (h.key === key ? { ...h, ...patch } : h)))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (save.isPending) return
    const body: WebhookRequest = {
      name: form.name,
      description: form.description,
      url: form.url.trim(),
      enabled: form.enabled,
      secret: secret === '' ? null : secret,
      headers: headers.map((h) => ({ name: h.name.trim(), value: keepsValue(h) && h.value === '' ? null : h.value })),
      timeout_seconds: Number(form.timeout) || 0,
      max_attempts: Number(form.attempts) || 0,
    }
    save.mutate(
      { id: webhook?.id, body },
      {
        onSuccess: () => {
          toast.success(webhook ? 'Webhook atualizado' : 'Webhook criado')
          onDone()
        },
        // After the errors render: the first invalid field, or the summary.
        onError: () =>
          requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error-summary]')?.focus()),
      },
    )
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-4">
      {general && (
        <Alert variant="destructive" role="alert" tabIndex={-1} data-error-summary>
          <AlertDescription>{general}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="wh-name" label="Nome" error={fields.name}>
          <Input required maxLength={100} value={form.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" />
        </FormField>
        <FormField id="wh-desc" label="Descrição" error={fields.description}>
          <Input maxLength={500} value={form.description} onChange={(e) => set('description', e.target.value)} autoComplete="off" />
        </FormField>
      </div>
      <FormField id="wh-url" label="URL de destino" error={fields.url} hint={urlHint(form.url, policy)}>
        <Input
          required
          type="url"
          inputMode="url"
          placeholder="https://"
          maxLength={2048}
          value={form.url}
          onChange={(e) => set('url', e.target.value)}
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
        />
      </FormField>
      <div className="space-y-1.5">
        <Label htmlFor="wh-secret">Segredo de assinatura</Label>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id="wh-secret"
            maxLength={256}
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder={webhook ? 'Mantido; preencha para trocar' : ''}
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 basis-60 font-mono"
            aria-invalid={fields.secret ? true : undefined}
            aria-describedby={fields.secret ? 'wh-secret-hint wh-secret-error' : 'wh-secret-hint'}
          />
          <Button type="button" variant="outline" onClick={() => setSecret(newSecret())}>
            <RefreshCw aria-hidden /> Gerar
          </Button>
          {secret && <CopyButton value={secret} label="Copiar" />}
        </div>
        <p id="wh-secret-hint" className="text-xs text-muted-foreground">
          Assina cada requisição (HMAC-SHA256). De 16 a 256 caracteres ASCII, sem espaços. Configure o mesmo valor no destino antes
          de salvar: depois de salvo, ele não é exibido de novo.
        </p>
        {fields.secret && (
          <p id="wh-secret-error" className="text-sm text-destructive">
            {fields.secret}
          </p>
        )}
      </div>
      <fieldset className="min-w-0 space-y-2">
        <legend className="text-sm font-medium">Cabeçalhos personalizados</legend>
        <p className="text-xs text-muted-foreground">
          Enviados em toda requisição, por exemplo um token exigido pelo destino (até {maxHeaders}). Os valores ficam criptografados e
          não são exibidos de novo; em um cabeçalho existente, deixe o valor em branco para mantê-lo.
        </p>
        {headers.map((h, i) => (
          <div key={h.key} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-start gap-2">
            <RowInput
              id={`wh-h${h.key}-name`}
              label={`Nome do cabeçalho ${i + 1}`}
              error={fields[`headers[${i}].name`]}
              value={h.name}
              placeholder="Authorization"
              maxLength={64}
              onChange={(name) => setHeader(h.key, { name })}
            />
            <RowInput
              id={`wh-h${h.key}-value`}
              label={`Valor do cabeçalho ${i + 1}`}
              error={fields[`headers[${i}].value`]}
              value={h.value}
              placeholder={keepsValue(h) ? 'Mantido' : ''}
              maxLength={1024}
              onChange={(value) => setHeader(h.key, { value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remover o cabeçalho ${h.name || i + 1}`}
              onClick={() => {
                save.reset() // header errors point to row positions
                setHeaders((hs) => hs.filter((x) => x.key !== h.key))
              }}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        ))}
        {fields.headers && <p className="text-sm text-destructive">{fields.headers}</p>}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={headers.length >= maxHeaders}
          onClick={() => {
            save.reset()
            setHeaders((hs) => [...hs, { key: rowKey++, name: '', value: '', original: '' }])
          }}
        >
          <Plus aria-hidden /> Adicionar cabeçalho
        </Button>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="wh-timeout"
          label="Tempo limite por tentativa (s)"
          error={fields.timeout_seconds}
          hint={maxTimeout ? `De 1 a ${maxTimeout} s (limite das Configurações gerais).` : undefined}
        >
          <Input type="number" inputMode="numeric" min={1} max={maxTimeout} value={form.timeout} onChange={(e) => set('timeout', e.target.value)} />
        </FormField>
        <FormField
          id="wh-attempts"
          label="Tentativas por entrega"
          error={fields.max_attempts}
          hint={maxAttempts ? `De 1 a ${maxAttempts}, contando a primeira (limite das Configurações gerais).` : undefined}
        >
          <Input type="number" inputMode="numeric" min={1} max={maxAttempts} value={form.attempts} onChange={(e) => set('attempts', e.target.value)} />
        </FormField>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="wh-enabled" checked={form.enabled} onCheckedChange={(v) => set('enabled', v)} aria-describedby="wh-enabled-hint" />
        <Label htmlFor="wh-enabled">Ativo</Label>
        <span id="wh-enabled-hint" className="text-xs text-muted-foreground">
          Desativado, não recebe eventos; o envio de teste continua disponível.
        </span>
      </div>
      <DialogFooter>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

type RowInputProps = { id: string; label: string; error?: string; value: string; placeholder: string; maxLength: number; onChange: (v: string) => void }

/** A header cell: labelled for screen readers, with its error under it. */
function RowInput({ id, label, error, value, placeholder, maxLength, onChange }: RowInputProps) {
  return (
    <div className="min-w-0 space-y-1">
      <Input
        id={id}
        aria-label={label}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        spellCheck={false}
        className="font-mono"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

type Props = { webhook?: Webhook; policy?: WebhookPolicy; trigger: ReactNode }

export function WebhookFormDialog({ webhook, policy, trigger }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      {/* A click outside doesn't throw away a half-filled form; Esc and the close button still close it. */}
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{webhook ? 'Editar webhook' : 'Novo webhook'}</DialogTitle>
          <DialogDescription>
            Cada requisição é um POST JSON assinado com o segredo; o receptor confere a assinatura antes de confiar no conteúdo.
          </DialogDescription>
        </DialogHeader>
        <WebhookForm webhook={webhook} policy={policy} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

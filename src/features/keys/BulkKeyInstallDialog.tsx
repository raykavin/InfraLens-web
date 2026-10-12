import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { CircleCheck, CircleX, Loader, ShieldQuestion } from 'lucide-react'
import { ApiError, errorMessage } from '@/api/client'
import type { BulkInstall, KeyOperation } from '@/api/types'
import { ErrorState } from '@/components/ErrorState'
import { FormField } from '@/components/FormField'
import { LoadingState } from '@/components/LoadingState'
import { StateBadge } from '@/components/StateBadge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useCredentials } from '@/features/credentials/hooks'
import { useServers } from '@/features/servers/hooks'
import { skipReasonLabel } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { KeyOperationProgress } from './KeyOperationProgress'
import { useKeyOperations, useStartBulkInstall } from './hooks'

const MAX_SERVERS = 100

const outcome: Record<KeyOperation['status'], { icon: typeof CircleCheck; color: string; label: string }> = {
  running: { icon: Loader, color: 'text-status-neutral animate-spin motion-reduce:animate-none', label: 'Em andamento' },
  succeeded: { icon: CircleCheck, color: 'text-status-good', label: 'Concluída' },
  failed: { icon: CircleX, color: 'text-status-critical', label: 'Falhou' },
}

/** Live outcome of every operation started by the bulk request. */
function Results({ result }: { result: BulkInstall }) {
  const queries = useKeyOperations(result.operations.map((o) => o.id))
  const ops = queries.map((q, i) => q.data ?? result.operations[i])
  const count = (s: KeyOperation['status']) => ops.filter((o) => o.status === s).length

  return (
    <div className="space-y-4">
      <p role="status" className="text-sm font-medium">
        {count('succeeded')} concluída(s) · {count('failed')} com falha · {count('running')} em andamento
        {result.skipped.length > 0 && ` · ${result.skipped.length} ignorado(s)`}
      </p>
      <ul className="divide-y rounded-md border">
        {ops.map((op) => {
          const o = outcome[op.status]
          const Icon = o.icon
          return (
            <li key={op.id} className="p-3 text-sm">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                  <Icon aria-hidden className={cn('size-4 shrink-0', o.color)} />
                  <span className="font-medium">{op.server_name}</span>
                  <span className="text-muted-foreground">
                    {o.label} · {op.remote_user}
                  </span>
                  {op.status === 'failed' && op.message && <span className="basis-full pl-6 text-destructive">{op.message}</span>}
                </summary>
                <div className="pt-3 pl-6">
                  <KeyOperationProgress op={op} />
                </div>
              </details>
            </li>
          )
        })}
      </ul>
      {result.skipped.length > 0 && (
        <div className="text-sm">
          <p className="font-medium">Ignorados</p>
          <ul className="list-inside list-disc text-muted-foreground">
            {result.skipped.map((s) => (
              <li key={s.server_id}>
                {s.name || `#${s.server_id}`}: {skipReasonLabel(s.reason)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/**
 * Installs one credential on many servers with the same temporary password
 * or key. Each server runs the regular install (verify, rollback on
 * failure). Secrets live only in this component and are dropped on close.
 */
function BulkForm({ credentialId: presetCredential }: { credentialId?: number }) {
  // shortcut: lists the first 100 servers (the API cap per request); add paging if fleets grow past that.
  const servers = useServers({ page: { page: 1, per_page: MAX_SERVERS }, sort: 'name' })
  const creds = useCredentials({ status: 'active', page: { page: 1, per_page: 100 } })
  const [credentialId, setCredentialId] = useState(presetCredential)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [filter, setFilter] = useState('')
  const [remoteUser, setRemoteUser] = useState('')
  const [mode, setMode] = useState<'password' | 'key'>('password')
  const [password, setPassword] = useState('')
  const [privateKey, setPrivateKey] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [useForMonitoring, setUseForMonitoring] = useState(true)
  const start = useStartBulkInstall()

  const all = useMemo(() => servers.data?.data ?? [], [servers.data])
  const visible = useMemo(() => {
    const f = filter.trim().toLowerCase()
    return f ? all.filter((s) => s.name.toLowerCase().includes(f) || s.host.includes(f)) : all
  }, [all, filter])
  const eligible = (s: (typeof all)[number]) => s.host_key_status === 'trusted'
  const fields = start.error instanceof ApiError ? start.error.fieldErrors() : {}
  const hasAccess = mode === 'password' ? password !== '' : privateKey.trim() !== ''

  if (start.data) return <Results result={start.data} />
  if (servers.isPending) return <LoadingState rows={4} />
  if (servers.isError) return <ErrorState error={servers.error} onRetry={() => void servers.refetch()} />

  const toggle = (id: number, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  const selectWhere = (pred: (s: (typeof all)[number]) => boolean) =>
    setSelected(new Set(visible.filter((s) => eligible(s) && pred(s)).map((s) => s.id)))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!credentialId || selected.size === 0 || !hasAccess || start.isPending) return
    start.mutate(
      {
        server_ids: [...selected],
        credential_id: credentialId,
        remote_user: remoteUser.trim(),
        access: mode === 'password' ? { password } : { private_key: privateKey, passphrase: passphrase || undefined },
        use_for_monitoring: useForMonitoring,
      },
      {
        // Sent once; nothing is kept after the request.
        onSettled: () => {
          setPassword('')
          setPrivateKey('')
          setPassphrase('')
        },
      },
    )
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="bk-cred">Credencial a instalar</Label>
        <Select value={credentialId ? String(credentialId) : undefined} onValueChange={(v) => setCredentialId(Number(v))} disabled={presetCredential !== undefined}>
          <SelectTrigger id="bk-cred" className="w-full">
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            {creds.data?.data.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <fieldset className="min-w-0 space-y-2">
        <legend className="mb-1 text-sm font-semibold">Servidores ({selected.size} selecionado(s))</legend>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input aria-label="Filtrar servidores" placeholder="Filtrar por nome ou IP" value={filter} onChange={(e) => setFilter(e.target.value)} className="sm:max-w-56" />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => selectWhere(() => true)}>
              Todos os elegíveis
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => selectWhere((s) => s.status.state === 'auth_error')}>
              Com erro de autenticação
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Limpar
            </Button>
          </div>
        </div>
        {fields.server_ids && <p className="text-sm text-destructive">{fields.server_ids}</p>}
        <ul className="max-h-72 divide-y overflow-y-auto rounded-md border">
          {visible.map((s) => {
            const ok = eligible(s)
            const id = `bk-srv-${s.id}`
            return (
              <li key={s.id} className={cn('flex items-center gap-3 px-3 py-2', !ok && 'opacity-60')}>
                <Checkbox id={id} disabled={!ok} checked={selected.has(s.id)} onCheckedChange={(c) => toggle(s.id, c === true)} />
                <Label htmlFor={id} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 font-normal">
                  <span className="font-medium">{s.name}</span>
                  <span className="text-muted-foreground">
                    {s.host} · {s.username}
                  </span>
                  {ok ? (
                    <StateBadge state={s.status.state} className="text-xs" />
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs">
                      <ShieldQuestion aria-hidden className="size-3.5 text-status-warning" /> Identidade não confirmada
                    </span>
                  )}
                </Label>
              </li>
            )
          })}
          {visible.length === 0 && <li className="px-3 py-4 text-sm text-muted-foreground">Nenhum servidor corresponde ao filtro.</li>}
        </ul>
        <p className="text-xs text-muted-foreground">
          Servidores sem identidade confirmada não podem ser selecionados; confirme-os na página do servidor.
        </p>
      </fieldset>

      <FormField id="bk-user" label="Usuário remoto (opcional)" error={fields.remote_user} hint="Vazio: usa o usuário de monitoramento cadastrado em cada servidor.">
        <Input maxLength={32} value={remoteUser} onChange={(e) => setRemoteUser(e.target.value)} autoComplete="off" spellCheck={false} />
      </FormField>

      <fieldset className="min-w-0 space-y-3">
        <legend className="mb-1 text-sm font-semibold">Acesso temporário (o mesmo para todos)</legend>
        <p className="text-sm text-muted-foreground">Usado somente nesta operação; não é armazenado nem registrado em logs.</p>
        <Tabs value={mode} onValueChange={(v) => setMode(v as 'password' | 'key')}>
          <TabsList>
            <TabsTrigger value="password">Senha</TabsTrigger>
            <TabsTrigger value="key">Chave privada</TabsTrigger>
          </TabsList>
          <TabsContent value="password" className="pt-2">
            <FormField id="bk-password" label="Senha do usuário remoto">
              <Input type="password" maxLength={1024} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
            </FormField>
          </TabsContent>
          <TabsContent value="key" className="space-y-3 pt-2">
            <FormField id="bk-key" label="Chave privada (formato OpenSSH ou PEM)" error={fields['access.private_key']}>
              <Textarea rows={5} maxLength={16384} value={privateKey} onChange={(e) => setPrivateKey(e.target.value)} spellCheck={false} autoComplete="off" className="font-mono text-xs" />
            </FormField>
            <FormField id="bk-pass" label="Passphrase (se houver)">
              <Input type="password" maxLength={1024} value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoComplete="off" />
            </FormField>
          </TabsContent>
        </Tabs>
      </fieldset>

      <div className="flex items-start gap-2">
        <Checkbox id="bk-monitor" checked={useForMonitoring} onCheckedChange={(c) => setUseForMonitoring(c === true)} />
        <Label htmlFor="bk-monitor" className="leading-snug">
          Usar esta credencial e usuário no monitoramento de cada servidor após a validação
        </Label>
      </div>

      {start.isError && Object.keys(fields).length === 0 && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{errorMessage(start.error)}</AlertDescription>
        </Alert>
      )}
      <DialogFooter>
        <Button type="submit" disabled={!credentialId || selected.size === 0 || !hasAccess || start.isPending}>
          {start.isPending ? 'Iniciando…' : `Instalar em ${selected.size} servidor(es)`}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function BulkKeyInstallDialog({ credentialId, trigger }: { credentialId?: number; trigger: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Instalar chave em massa</DialogTitle>
          <DialogDescription>
            Cada servidor passa pelo fluxo normal: instala em authorized_keys preservando o conteúdo, testa a nova chave e desfaz a
            instalação se o teste falhar. O acesso anterior é mantido.
          </DialogDescription>
        </DialogHeader>
        <BulkForm credentialId={credentialId} />
      </DialogContent>
    </Dialog>
  )
}

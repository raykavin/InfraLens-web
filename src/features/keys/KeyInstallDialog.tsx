import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiError, errorMessage } from '@/api/client'
import { ErrorState } from '@/components/ErrorState'
import { FormField } from '@/components/FormField'
import { LoadingState } from '@/components/LoadingState'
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
import { HostIdentity } from '@/features/servers/HostIdentity'
import { useServer, useServers } from '@/features/servers/hooks'
import { useKeyOperation, useStartKeyOperation } from './hooks'
import { KeyOperationProgress } from './KeyOperationProgress'

type Props = { serverId?: number; credentialId?: number; trigger: ReactNode }

function Progress({ id }: { id: string }) {
  const op = useKeyOperation(id)
  if (op.isPending) return <LoadingState rows={3} />
  if (op.isError) return <ErrorState error={op.error} onRetry={() => void op.refetch()} />
  return <KeyOperationProgress op={op.data} />
}

/**
 * Installs a credential's public key on a server, authenticating once with
 * a temporary password or key. Secrets live only in this component's state
 * and are dropped when the dialog closes (the content unmounts).
 */
function Wizard(props: Omit<Props, 'trigger'>) {
  // shortcut: the selectors list the first 100 entries; add search when installs grow beyond that.
  const servers = useServers({ page: { page: 1, per_page: 100 }, sort: 'name' })
  const creds = useCredentials({ status: 'active', page: { page: 1, per_page: 100 } })
  const [serverId, setServerId] = useState(props.serverId)
  const [credentialId, setCredentialId] = useState(props.credentialId)
  const server = useServer(serverId ?? 0)
  const [remoteUser, setRemoteUser] = useState<string>()
  const [mode, setMode] = useState<'password' | 'key'>('password')
  const [password, setPassword] = useState('')
  const [privateKey, setPrivateKey] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [useForMonitoring, setUseForMonitoring] = useState(true)
  const start = useStartKeyOperation()

  const srv = serverId ? server.data?.server : undefined
  const user = remoteUser ?? srv?.username ?? ''
  const trusted = srv?.host_key_status === 'trusted'
  const hasAccess = mode === 'password' ? password !== '' : privateKey.trim() !== ''
  const fields = start.error instanceof ApiError ? start.error.fieldErrors() : {}

  if (start.data) return <Progress id={start.data.id} />

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!serverId || !credentialId || !trusted || !hasAccess || start.isPending) return
    start.mutate(
      {
        kind: 'install',
        body: {
          server_id: serverId,
          credential_id: credentialId,
          remote_user: user,
          access: mode === 'password' ? { password } : { private_key: privateKey, passphrase: passphrase || undefined },
          use_for_monitoring: useForMonitoring,
        },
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

  const readKeyFile = async (file: File | undefined) => {
    if (file) setPrivateKey(await file.text())
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">1. Servidor e credencial</legend>
        <div className="space-y-1.5">
          <Label htmlFor="ki-server">Servidor</Label>
          <Select
            value={serverId ? String(serverId) : undefined}
            onValueChange={(v) => {
              setServerId(Number(v))
              setRemoteUser(undefined)
            }}
            disabled={props.serverId !== undefined}
          >
            <SelectTrigger id="ki-server" className="w-full">
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {servers.data?.data.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.name} ({s.host})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ki-cred">Credencial a instalar</Label>
          <Select
            value={credentialId ? String(credentialId) : undefined}
            onValueChange={(v) => setCredentialId(Number(v))}
            disabled={props.credentialId !== undefined}
          >
            <SelectTrigger id="ki-cred" className="w-full">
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
        <FormField id="ki-user" label="Usuário remoto" error={fields.remote_user} hint="A chave é instalada em ~/.ssh/authorized_keys deste usuário.">
          <Input maxLength={32} value={user} onChange={(e) => setRemoteUser(e.target.value)} autoComplete="off" spellCheck={false} />
        </FormField>
      </fieldset>

      {srv && (
        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-2 text-sm font-semibold">2. Identidade do host</legend>
          <HostIdentity server={srv} />
        </fieldset>
      )}

      <fieldset className="min-w-0 space-y-3">
        <legend className="mb-2 text-sm font-semibold">3. Acesso temporário</legend>
        <p className="text-sm text-muted-foreground">
          Usado somente nesta operação; não é armazenado nem registrado em logs.
        </p>
        <Tabs value={mode} onValueChange={(v) => setMode(v as 'password' | 'key')}>
          <TabsList>
            <TabsTrigger value="password">Senha</TabsTrigger>
            <TabsTrigger value="key">Chave privada</TabsTrigger>
          </TabsList>
          <TabsContent value="password" className="pt-2">
            <FormField id="ki-password" label="Senha do usuário remoto">
              <Input type="password" maxLength={1024} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
            </FormField>
          </TabsContent>
          <TabsContent value="key" className="space-y-3 pt-2">
            <FormField id="ki-key" label="Chave privada (formato OpenSSH ou PEM)" error={fields['access.private_key']}>
              <Textarea
                rows={5}
                maxLength={16384}
                value={privateKey}
                onChange={(e) => setPrivateKey(e.target.value)}
                spellCheck={false}
                autoComplete="off"
                className="font-mono text-xs"
              />
            </FormField>
            <div className="space-y-1.5">
              <Label htmlFor="ki-key-file">Ou carregue o arquivo</Label>
              <Input id="ki-key-file" type="file" onChange={(e) => void readKeyFile(e.target.files?.[0])} />
            </div>
            <FormField id="ki-pass" label="Passphrase (se houver)">
              <Input type="password" maxLength={1024} value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoComplete="off" />
            </FormField>
          </TabsContent>
        </Tabs>
      </fieldset>

      <div className="flex items-start gap-2">
        <Checkbox id="ki-monitor" checked={useForMonitoring} onCheckedChange={(c) => setUseForMonitoring(c === true)} />
        <Label htmlFor="ki-monitor" className="leading-snug">
          Usar esta credencial e usuário no monitoramento do servidor após a validação
        </Label>
      </div>

      {start.isError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{errorMessage(start.error)}</AlertDescription>
        </Alert>
      )}
      {srv && !trusted && (
        <p className="text-sm text-muted-foreground">Confirme a identidade do host para continuar.</p>
      )}
      <DialogFooter>
        <Button type="submit" disabled={!serverId || !credentialId || !trusted || !hasAccess || !user || start.isPending}>
          {start.isPending ? 'Iniciando…' : 'Instalar chave'}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function KeyInstallDialog({ trigger, ...rest }: Props) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Instalar chave pública no servidor</DialogTitle>
          <DialogDescription>
            O conteúdo existente de authorized_keys é preservado, duplicatas são evitadas e o acesso anterior só deixa de ser
            usado depois que a nova chave é validada.
          </DialogDescription>
        </DialogHeader>
        <Wizard {...rest} />
      </DialogContent>
    </Dialog>
  )
}

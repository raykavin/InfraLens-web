import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { KeyRound, Pencil, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/api/client'
import type { Profile, User } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { FormField } from '@/components/FormField'
import { LoadingState } from '@/components/LoadingState'
import { SectionHead } from '@/components/SectionHead'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useCan, useSession } from '@/features/auth/hooks'
import { formatDateTime, formatRelative } from '@/lib/format'
import { profileLabel } from '@/lib/labels'
import { badgeClass } from '@/lib/status'
import { useCreateUser, useResetPassword, useUpdateUser, useUsers } from './hooks'

const profiles: Profile[] = ['viewer', 'operator', 'admin']
const profileOptions = profiles.map((p) => ({ value: p, label: profileLabel[p] }))

/** Moves focus to the form's first invalid field, or to its error summary. */
function focusError(form: HTMLFormElement | null) {
  requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error-summary]')?.focus())
}

function formError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.hasCode('ERR_OWN_ACCOUNT')) return 'Você não pode desativar a própria conta nem mudar o próprio perfil; peça a outro administrador.'
    if (err.hasCode('ERR_LAST_ADMIN')) return 'A plataforma precisa de pelo menos um administrador ativo.'
  }
  return errorMessage(err)
}

function GeneralError({ err }: { err: unknown }) {
  return (
    <Alert variant="destructive" role="alert" tabIndex={-1} data-error-summary>
      <AlertDescription>{formError(err)}</AlertDescription>
    </Alert>
  )
}

function ProfileChoice({ value, onChange, disabled }: { value: Profile; onChange: (p: Profile) => void; disabled?: boolean }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">Perfil</p>
      <SegmentedControl label="Perfil" value={value} onChange={onChange} options={profileOptions} disabled={disabled} />
    </div>
  )
}

/** A new account: username (fixed afterwards), name, e-mail, profile and the first password. */
function CreateUserDialog() {
  const [open, setOpen] = useState(false)
  const create = useCreateUser()
  const form = useRef<HTMLFormElement>(null)
  const blank = { username: '', name: '', email: '', profile: 'viewer' as Profile, password: '', confirm: '' }
  const [v, setV] = useState(blank)
  const [mismatch, setMismatch] = useState(false)
  const fields = create.error instanceof ApiError ? create.error.fieldErrors() : {}
  const set = (k: 'username' | 'name' | 'email' | 'password' | 'confirm') => (e: { target: { value: string } }) =>
    setV((x) => ({ ...x, [k]: e.target.value }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (create.isPending) return
    if (v.password !== v.confirm) {
      setMismatch(true)
      focusError(form.current)
      return
    }
    setMismatch(false)
    create.mutate(
      { username: v.username, name: v.name, email: v.email, profile: v.profile, password: v.password },
      {
        onSuccess: (u) => {
          toast.success(`Usuário ${u.username} criado. Passe a senha a ele por um canal seguro.`)
          setOpen(false)
        },
        onError: () => focusError(form.current),
      },
    )
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) {
          setV(blank)
          setMismatch(false)
          create.reset()
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden /> Novo usuário
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo usuário</DialogTitle>
          <DialogDescription>O usuário não muda depois. A pessoa pode trocar a senha em Minha conta.</DialogDescription>
        </DialogHeader>
        <form ref={form} noValidate onSubmit={submit} className="space-y-4">
          {create.isError && Object.keys(fields).length === 0 && <GeneralError err={create.error} />}
          <FormField id="user-username" label="Usuário" error={fields.username} hint="Letras, dígitos, ponto, hífen ou sublinhado.">
            <Input autoComplete="off" autoCapitalize="none" spellCheck={false} required value={v.username} onChange={set('username')} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="user-name" label="Nome" error={fields.name}>
              <Input autoComplete="off" value={v.name} onChange={set('name')} />
            </FormField>
            <FormField id="user-email" label="E-mail" error={fields.email}>
              <Input type="email" autoComplete="off" value={v.email} onChange={set('email')} />
            </FormField>
          </div>
          <ProfileChoice value={v.profile} onChange={(profile) => setV((x) => ({ ...x, profile }))} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="user-password" label="Senha inicial" error={fields.password} hint="Pelo menos 12 caracteres.">
              <Input type="password" autoComplete="new-password" required minLength={12} value={v.password} onChange={set('password')} />
            </FormField>
            <FormField id="user-confirm" label="Confirmar a senha" error={mismatch ? 'As senhas não conferem' : undefined}>
              <Input type="password" autoComplete="new-password" required value={v.confirm} onChange={set('confirm')} />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={create.isPending || !v.username.trim() || !v.password || !v.confirm}>
              {create.isPending ? 'Criando…' : 'Criar usuário'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Name, e-mail, profile and whether the account is active; never one's own profile or status. */
function EditUserDialog({ user, self }: { user: User; self: boolean }) {
  const [open, setOpen] = useState(false)
  const update = useUpdateUser()
  const form = useRef<HTMLFormElement>(null)
  const start = { name: user.name, email: user.email, profile: user.profile, active: !user.disabled }
  const [v, setV] = useState(start)
  const fields = update.error instanceof ApiError ? update.error.fieldErrors() : {}

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (update.isPending) return
    update.mutate(
      { id: user.id, req: { name: v.name, email: v.email, profile: v.profile, disabled: !v.active } },
      {
        onSuccess: () => {
          toast.success(v.active ? 'Usuário atualizado' : 'Usuário desativado; as sessões dele foram encerradas.')
          setOpen(false)
        },
        onError: () => focusError(form.current),
      },
    )
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) {
          setV(start)
          update.reset()
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Editar ${user.username}`} title="Editar">
          <Pencil aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar {user.username}</DialogTitle>
          <DialogDescription>
            {self ? 'Na sua própria conta, o perfil e o estado só mudam pelas mãos de outro administrador.' : 'Um novo perfil vale na próxima ação da pessoa.'}
          </DialogDescription>
        </DialogHeader>
        <form ref={form} noValidate onSubmit={submit} className="space-y-4">
          {update.isError && Object.keys(fields).length === 0 && <GeneralError err={update.error} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id={`edit-name-${user.id}`} label="Nome" error={fields.name}>
              <Input autoComplete="off" value={v.name} onChange={(e) => setV((x) => ({ ...x, name: e.target.value }))} />
            </FormField>
            <FormField id={`edit-email-${user.id}`} label="E-mail" error={fields.email}>
              <Input type="email" autoComplete="off" value={v.email} onChange={(e) => setV((x) => ({ ...x, email: e.target.value }))} />
            </FormField>
          </div>
          <ProfileChoice value={v.profile} onChange={(profile) => setV((x) => ({ ...x, profile }))} disabled={self} />
          <div className="flex items-center gap-2">
            <Switch
              id={`edit-active-${user.id}`}
              checked={v.active}
              disabled={self}
              onCheckedChange={(active) => setV((x) => ({ ...x, active }))}
            />
            <Label htmlFor={`edit-active-${user.id}`}>Conta ativa</Label>
          </div>
          <p className="text-xs text-muted-foreground">Desativada, a conta não entra, perde as sessões abertas e não recebe notificações.</p>
          <DialogFooter>
            <Button type="submit" disabled={update.isPending}>
              {update.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** A new password chosen by an administrator: unlocks the account and ends its sessions. */
function ResetPasswordDialog({ user }: { user: User }) {
  const [open, setOpen] = useState(false)
  const reset = useResetPassword()
  const form = useRef<HTMLFormElement>(null)
  const [v, setV] = useState({ password: '', confirm: '' })
  const [mismatch, setMismatch] = useState(false)
  const fields = reset.error instanceof ApiError ? reset.error.fieldErrors() : {}

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (reset.isPending) return
    if (v.password !== v.confirm) {
      setMismatch(true)
      focusError(form.current)
      return
    }
    setMismatch(false)
    reset.mutate(
      { id: user.id, req: { password: v.password } },
      {
        onSuccess: () => {
          toast.success(`Senha de ${user.username} redefinida. Passe a nova senha por um canal seguro.`)
          setOpen(false)
        },
        onError: () => focusError(form.current),
      },
    )
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) {
          setV({ password: '', confirm: '' })
          setMismatch(false)
          reset.reset()
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Redefinir a senha de ${user.username}`} title="Redefinir senha">
          <KeyRound aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Redefinir a senha de {user.username}</DialogTitle>
          <DialogDescription>A conta é desbloqueada e as sessões abertas dela terminam.</DialogDescription>
        </DialogHeader>
        <form ref={form} noValidate onSubmit={submit} className="space-y-4">
          {reset.isError && Object.keys(fields).length === 0 && <GeneralError err={reset.error} />}
          <FormField id={`reset-password-${user.id}`} label="Nova senha" error={fields.password} hint="Pelo menos 12 caracteres.">
            <Input
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              value={v.password}
              onChange={(e) => setV((x) => ({ ...x, password: e.target.value }))}
            />
          </FormField>
          <FormField id={`reset-confirm-${user.id}`} label="Confirmar a senha" error={mismatch ? 'As senhas não conferem' : undefined}>
            <Input type="password" autoComplete="new-password" required value={v.confirm} onChange={(e) => setV((x) => ({ ...x, confirm: e.target.value }))} />
          </FormField>
          <DialogFooter>
            <Button type="submit" disabled={reset.isPending || !v.password || !v.confirm}>
              {reset.isPending ? 'Redefinindo…' : 'Redefinir senha'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Status({ u }: { u: User }): ReactNode {
  if (u.disabled) return <span className={badgeClass}>Desativada</span>
  if (u.locked) return <span className={badgeClass}>Bloqueada até {formatDateTime(u.locked_until)}</span>
  if (!u.has_password) return <span className={badgeClass}>Sem senha</span>
  return <span className={badgeClass}>Ativa</span>
}

/** The platform's accounts: administrators create them, choose their profile, reset passwords and disable them. */
export function UsersSection() {
  const can = useCan()
  const me = useSession().data?.user.id
  const write = can('users:write')
  const q = useUsers(true)
  return (
    <section aria-labelledby="users-title" className="panel space-y-4 rounded-xl p-5">
      <SectionHead
        id="users-title"
        eyebrow="Contas"
        title="Usuários"
        tag={q.data?.length}
        subtitle="Cada usuário tem um perfil. Senhas nunca aparecem aqui; um administrador pode redefini-las."
        aside={write ? <CreateUserDialog /> : undefined}
      />
      {q.isPending ? (
        <LoadingState rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.length === 0 ? (
        <EmptyState title="Nenhum usuário" description="Crie o primeiro usuário com o botão Novo usuário." />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <caption className="sr-only">Usuários da plataforma</caption>
            <TableHeader>
              <TableRow>
                <TableHead>Usuário</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Perfil</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Último acesso</TableHead>
                {write && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {q.data.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="max-w-56">
                    <div className="truncate font-medium" title={u.username}>
                      {u.username}
                      {u.id === me && <span className="ml-2 text-xs font-normal text-muted-foreground">(você)</span>}
                    </div>
                    {u.name && <div className="truncate text-xs text-muted-foreground">{u.name}</div>}
                  </TableCell>
                  <TableCell className="max-w-56 truncate text-sm">{u.email || '—'}</TableCell>
                  <TableCell>{profileLabel[u.profile] ?? u.profile}</TableCell>
                  <TableCell>
                    <Status u={u} />
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" title={formatDateTime(u.last_login_at)}>
                    {u.last_login_at ? formatRelative(u.last_login_at) : 'Nunca'}
                  </TableCell>
                  {write && (
                    <TableCell className="text-right whitespace-nowrap">
                      <EditUserDialog user={u} self={u.id === me} />
                      <ResetPasswordDialog user={u} />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  )
}

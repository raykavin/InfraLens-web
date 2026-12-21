import { useEffect, useRef, useState, type FormEvent } from 'react'
import { BellRing, Boxes, CircleAlert, Info, LogIn, ServerCog, ShieldCheck } from 'lucide-react'
import { Navigate, useSearchParams } from 'react-router'
import { ApiError, errorMessage } from '@/api/client'
import { BrandMark } from '@/components/BrandMark'
import { FormField } from '@/components/FormField'
import { LoadingState } from '@/components/LoadingState'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useLogin, useSession, useSetup, useSetupStatus } from './hooks'

// Only paths of this application.
function safeNext(p: string | null): string {
  return p && p.startsWith('/') && !p.startsWith('//') && !p.includes('\\') && !p.startsWith('/login') ? p : '/'
}

/** Moves focus to the form's first invalid field, or to its error summary. */
function focusError(form: HTMLFormElement | null) {
  requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error-summary]')?.focus())
}

function loginError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.hasCode('ERR_INVALID_CREDENTIALS')) {
      return 'Usuário ou senha incorretos. Depois de várias tentativas erradas seguidas, a conta fica bloqueada por alguns minutos.'
    }
    if (err.hasCode('ERR_ACCOUNT_DISABLED')) return 'Esta conta está desativada. Fale com um administrador da plataforma.'
    if (err.status === 429) return 'Muitas tentativas a partir deste endereço. Aguarde um minuto e tente de novo.'
  }
  return errorMessage(err)
}

function FormError({ message }: { message: string }) {
  return (
    <Alert variant="destructive" role="alert" tabIndex={-1} data-error-summary>
      <CircleAlert aria-hidden />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}

function LoginForm({ ended }: { ended: boolean }) {
  const login = useLogin()
  const form = useRef<HTMLFormElement>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const fields = login.error instanceof ApiError ? login.error.fieldErrors() : {}
  // Once the error is on screen: the invalid field, or the message.
  useEffect(() => {
    if (login.error) focusError(form.current)
  }, [login.error])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (login.isPending) return
    login.mutate({ username, password })
  }
  return (
    <form ref={form} noValidate onSubmit={submit} className="space-y-5">
      <div className="space-y-2">
        <p className="kicker">Acesso</p>
        <h1 className="text-[28px] leading-tight font-bold tracking-[-0.025em]">Entrar</h1>
        <p className="text-sm text-muted-foreground">
          Use o usuário e a senha da sua conta. O que você pode ver e fazer depende do perfil que um administrador deu a ela.
        </p>
      </div>
      {ended && !login.isError && (
        <Alert role="status">
          <Info aria-hidden />
          <AlertDescription>Sua sessão terminou. Entre de novo para continuar.</AlertDescription>
        </Alert>
      )}
      {login.isError && Object.keys(fields).length === 0 && <FormError message={loginError(login.error)} />}
      <FormField id="login-username" label="Usuário" error={fields.username}>
        <Input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
      </FormField>
      <FormField id="login-password" label="Senha" error={fields.password}>
        <Input name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </FormField>
      <Button type="submit" size="lg" className="h-auto min-h-11 w-full py-2.5 whitespace-normal" disabled={login.isPending || !username.trim() || !password}>
        <LogIn aria-hidden /> {login.isPending ? 'Entrando…' : 'Entrar'}
      </Button>
    </form>
  )
}

function SetupForm({ onDone }: { onDone: () => void }) {
  const setup = useSetup()
  const form = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState({ username: '', name: '', password: '', confirm: '' })
  const [mismatch, setMismatch] = useState(false)
  const err = setup.error instanceof ApiError ? setup.error : undefined
  const fields = err?.fieldErrors() ?? {}
  const done = err?.hasCode('ERR_SETUP_DONE') ?? false
  const set = (k: keyof typeof values) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [k]: e.target.value }))
  useEffect(() => {
    if (setup.error) focusError(form.current)
  }, [setup.error])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (setup.isPending) return
    if (values.password !== values.confirm) {
      setMismatch(true)
      focusError(form.current)
      return
    }
    setMismatch(false)
    setup.mutate(
      { username: values.username, name: values.name, password: values.password },
      { onError: (e) => e instanceof ApiError && e.hasCode('ERR_SETUP_DONE') && onDone() },
    )
  }
  return (
    <form ref={form} noValidate onSubmit={submit} className="space-y-5">
      <div className="space-y-2">
        <p className="kicker">Primeiro acesso</p>
        <h1 className="text-[28px] leading-tight font-bold tracking-[-0.025em]">Criar o administrador</h1>
        <p className="text-sm text-muted-foreground">
          Ainda não há nenhuma conta com senha. <strong className="text-foreground">A conta criada aqui será a administradora da plataforma</strong>:
          ela cadastra os demais usuários e escolhe o perfil de cada um em Acessos.
        </p>
      </div>
      {setup.isError && !done && Object.keys(fields).length === 0 && <FormError message={errorMessage(setup.error)} />}
      <FormField id="setup-name" label="Nome" error={fields.name}>
        <Input name="name" autoComplete="name" value={values.name} onChange={set('name')} />
      </FormField>
      <FormField id="setup-username" label="Usuário" error={fields.username} hint="Letras, dígitos, ponto, hífen ou sublinhado.">
        <Input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={values.username} onChange={set('username')} />
      </FormField>
      <FormField id="setup-password" label="Senha" error={fields.password} hint="Pelo menos 12 caracteres; uma frase longa vale.">
        <Input name="password" type="password" autoComplete="new-password" required minLength={12} value={values.password} onChange={set('password')} />
      </FormField>
      <FormField id="setup-confirm" label="Confirmar a senha" error={mismatch ? 'As senhas não conferem' : undefined}>
        <Input name="confirm" type="password" autoComplete="new-password" required value={values.confirm} onChange={set('confirm')} />
      </FormField>
      <Button
        type="submit"
        size="lg"
        className="h-auto min-h-11 w-full py-2.5 whitespace-normal"
        disabled={setup.isPending || !values.username.trim() || !values.password || !values.confirm}
      >
        <ShieldCheck aria-hidden /> {setup.isPending ? 'Criando…' : 'Criar administrador e entrar'}
      </Button>
    </form>
  )
}

export function LoginPage() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const session = useSession()
  const setup = useSetupStatus()
  if (session.data && !session.isError) return <Navigate to={next} replace />

  const ended = params.get('sessao') === 'encerrada'
  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <div className="grid-backdrop grid place-items-center px-4 py-10 sm:px-8 lg:bg-none">
        <div className="panel w-full max-w-[460px] space-y-7 rounded-xl p-6 sm:p-10 lg:max-w-[540px] xl:max-w-[600px] xl:p-12 2xl:max-w-[680px]">
          <div className="lg:hidden">
            <BrandMark />
          </div>
          {setup.isPending ? (
            <LoadingState rows={3} label="Carregando…" />
          ) : setup.data?.required ? (
            <SetupForm onDone={() => void setup.refetch()} />
          ) : (
            // An unreadable setup status falls back to signing in (the API refuses a setup once done).
            <LoginForm ended={ended} />
          )}
        </div>
      </div>
      {/* Always the dark console, as the reference's hero; decorative copy, the form is on the left. */}
      <section
        aria-label="Infra Lens"
        className="dark grid-backdrop relative hidden flex-col justify-between gap-10 overflow-hidden p-12 text-foreground lg:flex xl:p-16"
      >
        <BrandMark />
        <div className="max-w-xl space-y-6">
          <p className="kicker">Monitoramento de infraestrutura</p>
          <p className="text-[44px] leading-[1.04] font-bold tracking-[-0.035em] xl:text-[52px]">
            Servidores e containers <span className="text-brand-text">sob controle.</span>
          </p>
          <p className="max-w-md text-md leading-relaxed text-muted-foreground">
            Coleta por SSH, sem agentes: métricas, alertas, incidentes e notificações num só lugar.
          </p>
        </div>
        <ul className="grid max-w-2xl gap-px overflow-hidden rounded-lg border bg-border xl:grid-cols-3">
          {[
            { icon: ServerCog, title: 'Sem agentes', text: 'Nada instalado nos servidores monitorados.' },
            { icon: Boxes, title: 'Docker', text: 'Containers observados pelo SSH, sem expor a API do Docker.' },
            { icon: BellRing, title: 'Notificações', text: 'Webhooks e push no navegador com novas tentativas.' },
          ].map(({ icon: Icon, title, text }) => (
            <li key={title} className="space-y-1.5 bg-card p-4">
              <Icon aria-hidden className="size-5 text-brand-text" />
              <p className="text-sm font-semibold">{title}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

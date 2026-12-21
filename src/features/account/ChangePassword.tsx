import { useRef, useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { KeyRound } from 'lucide-react'
import { toast } from 'sonner'
import { api, ApiError, errorMessage } from '@/api/client'
import type { PasswordChangeRequest } from '@/api/types'
import { FormField } from '@/components/FormField'
import { SectionHead } from '@/components/SectionHead'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const empty = { current: '', next: '', confirm: '' }

/** The signed-in user changes their own password; their other sessions end. */
export function ChangePassword() {
  const change = useMutation({ mutationFn: (req: PasswordChangeRequest) => api.post<void>('/account/password', req) })
  const form = useRef<HTMLFormElement>(null)
  const [v, setV] = useState(empty)
  const [mismatch, setMismatch] = useState(false)
  const fields = change.error instanceof ApiError ? change.error.fieldErrors() : {}
  const general = change.isError && Object.keys(fields).length === 0 ? errorMessage(change.error) : ''
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }))
  const focusError = () =>
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error-summary]')?.focus())

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (change.isPending) return
    if (v.next !== v.confirm) {
      setMismatch(true)
      focusError()
      return
    }
    setMismatch(false)
    change.mutate(
      { current_password: v.current, new_password: v.next },
      {
        onSuccess: () => {
          setV(empty)
          change.reset()
          toast.success('Senha alterada. As suas outras sessões foram encerradas.')
        },
        onError: focusError,
      },
    )
  }
  return (
    <section aria-labelledby="password-title" className="panel space-y-4 rounded-xl p-5">
      <SectionHead
        id="password-title"
        eyebrow="Segurança"
        title="Alterar senha"
        subtitle="Ao trocar a senha, você continua conectado aqui e as suas sessões em outros navegadores terminam."
      />
      <form ref={form} noValidate onSubmit={submit} className="space-y-4">
        {general && (
          <Alert variant="destructive" role="alert" tabIndex={-1} data-error-summary>
            <AlertDescription>{general}</AlertDescription>
          </Alert>
        )}
        <FormField id="pw-current" label="Senha atual" error={fields.current_password}>
          <Input type="password" name="current-password" autoComplete="current-password" required value={v.current} onChange={set('current')} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="pw-new" label="Nova senha" error={fields.new_password} hint="Pelo menos 12 caracteres.">
            <Input type="password" name="new-password" autoComplete="new-password" required minLength={12} value={v.next} onChange={set('next')} />
          </FormField>
          <FormField id="pw-confirm" label="Confirmar a nova senha" error={mismatch ? 'As senhas não conferem' : undefined}>
            <Input type="password" name="confirm-password" autoComplete="new-password" required value={v.confirm} onChange={set('confirm')} />
          </FormField>
        </div>
        <Button type="submit" disabled={change.isPending || !v.current || !v.next || !v.confirm}>
          <KeyRound aria-hidden /> {change.isPending ? 'Alterando…' : 'Alterar senha'}
        </Button>
      </form>
    </section>
  )
}

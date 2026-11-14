import { Button } from '@/components/ui/button'
import { retrySavePreferences, usePreferenceSync } from '@/hooks/usePreferences'
import { formatDateTime } from '@/lib/format'

/** Whether the preferences reached the account. Only one copy per page is live, so a change is announced once. */
export function SyncStatus({ live = true }: { live?: boolean }) {
  const s = usePreferenceSync()
  return (
    <div className="text-xs text-muted-foreground" aria-live={live ? 'polite' : undefined}>
      {s.status === 'saving' && 'Salvando na sua conta…'}
      {s.status === 'saved' && (s.savedAt ? `Salvas na sua conta em ${formatDateTime(s.savedAt)}` : 'Salvas na sua conta')}
      {s.status === 'local' && 'Não foi possível carregar as da conta: as mudanças ficam só neste navegador.'}
      {s.status === 'rejected' && 'Uma mudança foi recusada pela API e não foi salva na sua conta.'}
      {s.status === 'error' && (
        <span className="text-destructive">
          Não foi possível salvar na sua conta.{' '}
          <Button variant="link" size="xs" className="h-auto p-0" onClick={retrySavePreferences}>
            Tentar de novo
          </Button>
        </span>
      )}
    </div>
  )
}

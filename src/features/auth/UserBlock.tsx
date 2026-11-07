import { LogOut, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { profileLabel } from '@/lib/labels'
import { useLogout, useSession } from './hooks'

/** Up to two initials of a name, for the reduced sidebar ("Ana Souza" → "AS"). */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase() || '?'
}

/**
 * Signed-in user, their profile and the sign-out action (sidebar). Compact
 * (the sidebar reduced to its icons) shows initials and, with SSO, a
 * sign-out icon.
 */
export function UserBlock({ compact = false }: { compact?: boolean }) {
  const { data } = useSession()
  const logout = useLogout()
  if (!data) return null
  // Profiles come ordered from least to most privileged: show the highest.
  const profile = data.profiles.at(-1)
  if (compact) {
    const who = `${data.user.name} · ${data.sso ? (profile ? profileLabel[profile] : '') : 'SSO não configurado'}`
    return (
      <div className="flex flex-col items-center gap-1.5">
        <span title={who} className="relative flex size-9 items-center justify-center rounded-full bg-surface-3 text-xs font-semibold">
          <span aria-hidden>{initials(data.user.name)}</span>
          <span className="sr-only">{who}</span>
          {!data.sso && <TriangleAlert aria-hidden className="absolute -right-1 -bottom-1 size-3.5 text-status-warning" />}
        </span>
        {data.sso && (
          <Button variant="ghost" size="icon-sm" onClick={() => logout.mutate()} disabled={logout.isPending} aria-label="Sair" title="Sair">
            <LogOut aria-hidden />
          </Button>
        )}
      </div>
    )
  }
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" title={data.user.email || data.user.name}>
          {data.user.name}
        </p>
        {data.sso ? (
          <p className="truncate text-xs text-muted-foreground">{profile ? profileLabel[profile] : ''}</p>
        ) : (
          // Everyone who opens the platform is this administrator: say so where the user is shown.
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <TriangleAlert aria-hidden className="size-3.5 shrink-0 text-status-warning" /> SSO não configurado
          </p>
        )}
      </div>
      {data.sso && (
        <Button variant="ghost" size="sm" onClick={() => logout.mutate()} disabled={logout.isPending}>
          <LogOut aria-hidden /> Sair
        </Button>
      )}
    </div>
  )
}

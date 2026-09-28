import { CircleCheck, CircleOff } from 'lucide-react'
import { badgeClass, badgeIconClass } from '@/lib/status'
import type { CredentialStatus } from '@/api/types'

export function CredentialStatusLabel({ status }: { status: CredentialStatus }) {
  return status === 'active' ? (
    <span className={badgeClass}>
      <CircleCheck aria-hidden className={`${badgeIconClass} text-status-good`} /> Ativa
    </span>
  ) : (
    <span className={badgeClass}>
      <CircleOff aria-hidden className={`${badgeIconClass} text-status-neutral`} /> Desativada
    </span>
  )
}

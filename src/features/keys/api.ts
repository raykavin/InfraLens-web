import { api } from '@/api/client'
import type { BulkInstall, KeyOperation } from '@/api/types'

/** Temporary access, sent once and kept only in memory by the backend. */
export type Access = { password?: string; private_key?: string; passphrase?: string }

export type InstallBody = {
  server_id: number
  credential_id: number
  remote_user: string
  access: Access
  use_for_monitoring: boolean
}

/** Empty remote_user: each server's own monitoring user. */
export type BulkInstallBody = Omit<InstallBody, 'server_id'> & { server_ids: number[] }

export type RemoveBody = { server_id: number; credential_id: number; remote_user: string; access?: Access }

export const installKey = (body: InstallBody) => api.post<KeyOperation>('/key-operations/install', body)
export const removeKey = (body: RemoveBody) => api.post<KeyOperation>('/key-operations/remove', body)
export const getKeyOperation = (id: string, signal?: AbortSignal) =>
  api.get<KeyOperation>(`/key-operations/${id}`, signal)
export const installKeysBulk = (body: BulkInstallBody) => api.post<BulkInstall>('/key-operations/install-bulk', body)

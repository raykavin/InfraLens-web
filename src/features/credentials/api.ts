import { api, apiUrl } from '@/api/client'
import type { Credential, CredentialDetail, CredentialStatus, Page, PageRequest, Rotation } from '@/api/types'

export type CredentialSearch = { query?: string; status?: CredentialStatus | ''; page: PageRequest }
export type ImportBody = { name: string; description: string; private_key: string; passphrase: string }

export const searchCredentials = (req: CredentialSearch, signal?: AbortSignal) =>
  api.post<Page<Credential>>('/credentials/search', req, signal)
export const getCredential = (id: number, signal?: AbortSignal) =>
  api.get<CredentialDetail>(`/credentials/${id}`, signal)
export const generateCredentials = (items: { name: string; description: string }[]) =>
  api.post<Credential[]>('/credentials/generate', { items })
export const importCredential = (body: ImportBody) => api.post<Credential>('/credentials/import', body)
export const updateCredential = (id: number, body: { name: string; description: string }) =>
  api.patch<Credential>(`/credentials/${id}`, body)
export const setCredentialStatus = (id: number, enabled: boolean) =>
  api.patch<Credential>(`/credentials/${id}/status`, { enabled })
export const deleteCredential = (id: number) => api.del(`/credentials/${id}`)
export const rotateCredential = (id: number) => api.post<Rotation>(`/credentials/${id}/rotate`)
/** Plain download link; the private key has no endpoint at all. */
export const publicKeyUrl = (id: number) => apiUrl(`/credentials/${id}/public-key`)

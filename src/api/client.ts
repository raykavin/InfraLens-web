// The only place that calls fetch: base URL, cookies, CSRF header,
// envelope parsing and error normalization.

import { appPath } from '@/lib/basePath'

export type ApiFieldError = {
  code: string
  message: string
  details?: { field?: string } & Record<string, unknown>
}

type Envelope<T> = {
  success: boolean
  message?: string
  data?: T
  errors?: ApiFieldError[]
}

// The API's field validation messages are English; the UI is pt-BR. Known
// shapes are translated here once, for every form; anything else passes through.
const fieldMessages: [RegExp, string][] = [
  [/^is required$/, 'Obrigatório'],
  [/^is too long$/, 'Muito longo'],
  [/^is too large$/, 'Muito grande'],
  [/^is invalid$/, 'Valor inválido'],
  [/^must have at most (\d+) characters$/, 'Use no máximo $1 caracteres'],
  [/^must have at most (\d+) items$/, 'No máximo $1 itens'],
  [/^must have at least (\d+) items$/, 'Pelo menos $1 itens'],
  [/^must be at most (\d+)$/, 'Deve ser no máximo $1'],
  [/^must be at least (\d+)$/, 'Deve ser no mínimo $1'],
  [/^must be between (\d+) and (\d+)$/, 'Deve estar entre $1 e $2'],
  [/^must be greater than 0$/, 'Deve ser maior que zero'],
  [/^must be a whole number$/, 'Use um número inteiro'],
  [/^must be at least 0 and below 50$/, 'Deve ser de 0 até menos de 50'],
  [/^must be below the critical level$/, 'Deve ser menor que o nível crítico'],
  [/^must be greater than the hysteresis \((.+)\)$/, 'Deve ser maior que a histerese ($1 pontos)'],
  [/^must be set together with the other level$/, 'Defina alerta e crítico juntos'],
  [/^must be longer than the connect and command timeouts together$/, 'Deve ser maior que a soma dos tempos limite de conexão e de comando'],
  [/^must be longer than the Docker command timeout$/, 'Deve ser maior que o tempo limite de comando do Docker'],
  [/^is not an administrable setting$/, 'Não pode ser alterado aqui'],
  [/^invalid preference key$/, 'Chave de preferência inválida'],
  [/^must be one of: (.+)$/, 'Use um destes valores: $1'],
  [/^must be a valid hostname or IP address$/, 'Informe um hostname ou endereço IP válido'],
  [/^must be a valid Linux user name$/, 'Informe um nome de usuário Linux válido'],
  [/^credential not found$/, 'Credencial não encontrada'],
  [/^the credential is disabled$/, 'A credencial está desativada'],
  [/^server not found$/, 'Servidor não encontrado'],
  [/^at most (\d+) tags$/, 'No máximo $1 tags'],
  [/^invalid tag "(.+)" \(.*\)$/, 'Tag inválida "$1": use letras, dígitos e _ . : / -, até 40 caracteres'],
  [/^must have at least (\d+) characters$/, 'Use pelo menos $1 caracteres'],
  [/^is taken$/, 'Já está em uso'],
  [/^is incorrect$/, 'Senha atual incorreta'],
  [/^must not be the username$/, 'Não use o nome de usuário como senha'],
  [/^must differ from the current password$/, 'Use uma senha diferente da atual'],
  [/^must have 2 to 64 letters, digits, dots, hyphens or underscores, starting with a letter or digit$/,
    'Use de 2 a 64 letras, dígitos, ponto, hífen ou sublinhado, começando por letra ou dígito'],
  [/^is not a valid e-mail$/, 'E-mail inválido'],
  [/^must be viewer, operator or admin$/, 'Escolha um perfil'],
  [/^must be 0 \(off\) or 1 \(on\)$/, 'Use ligado ou desligado'],
  [/^is repeated$/, 'Repetido'],
  [/^must be an http or https URL$/, 'Informe uma URL http ou https'],
  [/^must be an https URL$/, 'Informe uma URL https'],
  [/^must not contain a user or password$/, 'Não coloque usuário ou senha na URL; use o segredo ou um cabeçalho'],
  [/^must not contain a fragment$/, 'Remova o fragmento (#…) da URL'],
  [/^points to a private address outside the allowed networks$/, 'Aponta para um endereço privado fora das redes liberadas'],
  [/^points to a private address$/, 'Aponta para um endereço privado'],
  [/^is not a valid header name$/, 'Nome inválido: use letras, dígitos e hífen'],
  [/^is controlled by the platform$/, 'Definido pela plataforma; não pode ser alterado'],
  [/^must be one line of printable ASCII text$/, 'Use uma linha de texto ASCII imprimível'],
  [/^must be printable ASCII without spaces$/, 'Use caracteres ASCII imprimíveis, sem espaços'],
  [/^has an unknown alert kind$/, 'Tem um tipo de alerta desconhecido'],
  [/^must be warning or critical$/, 'Use alerta ou crítico'],
  [/^choose at least one transition$/, 'Escolha pelo menos uma transição'],
  [/^has an item that no longer exists$/, 'Um dos itens marcados não existe mais'],
  [/^has a value that is too long$/, 'Um dos valores é longo demais'],
  [/^an enabled rule needs at least one webhook or user$/, 'Uma regra ativa precisa de pelo menos um webhook ou usuário'],
]

export function translateFieldMessage(message: string): string {
  for (const [pattern, pt] of fieldMessages) if (pattern.test(message)) return message.replace(pattern, pt)
  return message
}

/** Every failed request becomes an ApiError; aborts are rethrown as-is. */
export class ApiError extends Error {
  readonly status: number
  readonly errors: ApiFieldError[]
  readonly kind: 'http' | 'network'

  constructor(kind: 'http' | 'network', status: number, errors: ApiFieldError[], message: string) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.errors = errors
  }

  /** Errors keyed by request field (from details.field). */
  fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const e of this.errors) {
      const field = e.details?.field
      if (typeof field === 'string' && field && !out[field]) out[field] = translateFieldMessage(e.message)
    }
    return out
  }

  /** Messages not tied to a field, for a form-level summary. */
  generalMessages(): string[] {
    return this.errors.filter((e) => typeof e.details?.field !== 'string').map((e) => e.message)
  }

  hasCode(code: string): boolean {
    return this.errors.some((e) => e.code === code)
  }
}

const configured = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

/**
 * The URL of an API path ("/servers"). An API on another origin
 * (VITE_API_BASE_URL, development) is used as configured; on the app's own
 * origin it lives under the app's base path (a proxy may serve it under a prefix).
 */
export function apiUrl(path: string): string {
  return configured ? `${configured}/api/v1${path}` : `${appPath('api/v1')}${path}`
}

function csrfToken(): string {
  const m = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/)
  return m ? decodeURIComponent(m[1]) : ''
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export async function request<T>(method: Method, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (method !== 'GET') headers['X-CSRF-Token'] = csrfToken()

  let res: Response
  try {
    res = await fetch(apiUrl(path), {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new ApiError('network', 0, [], 'Não foi possível contatar o servidor da plataforma.')
  }

  if (res.status === 204) return undefined as T

  let env: Envelope<T> | undefined
  try {
    env = (await res.json()) as Envelope<T>
  } catch (err) {
    // A live-event invalidation can cancel the query while the body is read: not a failure.
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    env = undefined
  }
  if (!res.ok || !env?.success) {
    const errors = env?.errors ?? []
    if (res.status >= 500 || errors.length === 0) {
      console.error('API request failed', method, path, res.status)
    }
    return Promise.reject(new ApiError('http', res.status, errors, errors[0]?.message ?? defaultMessage(res.status)))
  }
  return env.data as T
}

function defaultMessage(status: number): string {
  if (status === 403) return 'Requisição recusada. Recarregue a página e tente novamente.'
  if (status === 404) return 'Registro não encontrado.'
  if (status === 409) return 'A operação conflita com o estado atual.'
  return 'Ocorreu um erro inesperado. Tente novamente.'
}

/** Friendly message for any error shown to the user. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.kind === 'network') return err.message
    if (err.status >= 500) return 'Ocorreu um erro no servidor. Tente novamente.'
    return err.message
  }
  return 'Ocorreu um erro inesperado. Tente novamente.'
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, undefined, signal),
  post: <T>(path: string, body?: unknown, signal?: AbortSignal) => request<T>('POST', path, body ?? {}, signal),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  del: (path: string) => request<void>('DELETE', path),
}

/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API origin; empty means same origin (Vite proxy / nginx). Public. */
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

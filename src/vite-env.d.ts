/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base do backend. Vazio em dev (usa o proxy /api do Vite). */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

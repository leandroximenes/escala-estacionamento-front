/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base do backend. Vazio em dev (usa o proxy /api do Vite). */
  readonly VITE_API_URL?: string
  /** Client ID OAuth (Web) do Google. Lido no build. Sem ele, o botão de login fica desabilitado. */
  readonly VITE_GOOGLE_CLIENT_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Versão do package.json (a da tag de release), posta pelo `define` do vite.config.ts. */
declare const __APP_VERSION__: string

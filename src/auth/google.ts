// Integração com o Google Identity Services (GIS): o script oficial do Google
// que desenha o botão "Entrar com Google" e devolve o ID token (JWT).
// Docs: https://developers.google.com/identity/gsi/web/reference/js-reference

type CredentialResponse = { credential: string }

type ButtonOptions = {
  type?: 'standard' | 'icon'
  theme?: 'outline' | 'filled_blue' | 'filled_black'
  size?: 'large' | 'medium' | 'small'
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
  shape?: 'rectangular' | 'pill' | 'circle' | 'square'
  locale?: string
  width?: number
}

type GoogleAccountsId = {
  initialize(config: {
    client_id: string
    callback: (response: CredentialResponse) => void
    auto_select?: boolean
    ux_mode?: 'popup' | 'redirect'
  }): void
  renderButton(parent: HTMLElement, options: ButtonOptions): void
  disableAutoSelect(): void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } }
  }
}

const SCRIPT_URL = 'https://accounts.google.com/gsi/client'

export const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

let scriptPromise: Promise<GoogleAccountsId> | null = null

/** Carrega o script do Google uma única vez e devolve a API `google.accounts.id`. */
export function loadGoogleIdentity(): Promise<GoogleAccountsId> {
  if (window.google?.accounts.id) return Promise.resolve(window.google.accounts.id)
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => {
      const id = window.google?.accounts.id
      if (id) resolve(id)
      else reject(new Error('Google Identity Services indisponível'))
    }
    script.onerror = () => {
      scriptPromise = null // permite tentar de novo
      reject(new Error('Falha ao carregar o script do Google'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

// O Google recomenda chamar initialize() uma vez só. O callback aponta para
// o handler atual, que a tela pode trocar a cada renderização.
let credentialHandler: ((idToken: string) => void) | null = null
let initialized = false

export async function initGoogleSignIn(onCredential: (idToken: string) => void): Promise<GoogleAccountsId> {
  credentialHandler = onCredential
  const id = await loadGoogleIdentity()
  if (!initialized) {
    id.initialize({
      client_id: googleClientId,
      callback: (response) => credentialHandler?.(response.credential),
      auto_select: false,
    })
    initialized = true
  }
  return id
}

/** Depois de sair, impede o Google de logar de novo sozinho. */
export function disableGoogleAutoSelect() {
  window.google?.accounts.id.disableAutoSelect()
}

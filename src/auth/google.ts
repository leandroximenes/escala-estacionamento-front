// Login com Google por redirecionamento (OpenID Connect, só o ID token).
//
// A aba inteira vai para o Google e volta em /login/callback com o ID token
// no fragmento da URL (#id_token=...&state=...). Não usamos popup: no celular
// o popup vira uma aba nova e o token nunca volta para o app.
// Docs: https://developers.google.com/identity/openid-connect/openid-connect

export const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

export const CALLBACK_PATH = '/login/callback'

const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth'

// sessionStorage: sobrevive à ida e volta na mesma aba e some ao fechá-la.
const STATE_KEY = 'google_login_state'
const NONCE_KEY = 'google_login_nonce'

/** 32 bytes aleatórios em base64url. */
function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/** Leva a aba para a tela de login do Google. */
export function startGoogleSignIn() {
  const state = randomToken()
  const nonce = randomToken()
  sessionStorage.setItem(STATE_KEY, state)
  sessionStorage.setItem(NONCE_KEY, nonce)

  const params = new URLSearchParams({
    client_id: googleClientId,
    // Pela origem atual: o mesmo build serve em produção, localhost e túnel
    // (cada URL precisa estar cadastrada no Google Cloud Console).
    redirect_uri: window.location.origin + CALLBACK_PATH,
    response_type: 'id_token',
    scope: 'openid email profile',
    state,
    nonce,
    // Sempre mostra a escolha de conta: nada de login automático depois de sair.
    prompt: 'select_account',
  })
  window.location.assign(`${AUTH_ENDPOINT}?${params}`)
}

export type CallbackResult =
  | { kind: 'success'; idToken: string }
  | { kind: 'cancelled' } // voltou do Google sem escolher a conta
  | { kind: 'empty' } // abriram /login/callback sem retorno do Google
  | { kind: 'invalid' } // state/nonce não conferem ou resposta estranha

/** Lê o payload de um JWT sem verificar a assinatura (quem verifica é o backend). */
function jwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1]
  if (!part) return null
  try {
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/')
    const json = new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)))
    const payload: unknown = JSON.parse(json)
    return typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/**
 * Interpreta o fragmento devolvido pelo Google. Lê e apaga o state/nonce
 * guardados antes de comparar: cada ida ao Google vale para uma tentativa só.
 */
export function readGoogleCallback(hash: string): CallbackResult {
  const savedState = sessionStorage.getItem(STATE_KEY)
  const savedNonce = sessionStorage.getItem(NONCE_KEY)
  sessionStorage.removeItem(STATE_KEY)
  sessionStorage.removeItem(NONCE_KEY)

  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const error = params.get('error')
  const idToken = params.get('id_token')
  if (!error && !idToken) return { kind: 'empty' }

  // O state é conferido também no erro: só tratamos como cancelamento o que
  // veio de uma ida ao Google feita por este app.
  if (!savedState || params.get('state') !== savedState) return { kind: 'invalid' }
  if (error) return error === 'access_denied' ? { kind: 'cancelled' } : { kind: 'invalid' }

  const nonce = idToken ? jwtPayload(idToken)?.nonce : undefined
  if (!idToken || !savedNonce || nonce !== savedNonce) return { kind: 'invalid' }
  return { kind: 'success', idToken }
}

import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/client'
import { useAuth } from './AuthContext'
import { googleClientId, initGoogleSignIn } from './google'

// Botão oficial do Google. O ID token chega no callback e é trocado por uma
// sessão do app (POST /api/auth/google).
function GoogleSignInButton() {
  const { signIn } = useAuth()
  const containerRef = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [scriptFailed, setScriptFailed] = useState(false)

  useEffect(() => {
    if (!googleClientId) {
      console.warn('VITE_GOOGLE_CLIENT_ID não configurado: login com Google desabilitado.')
      return
    }

    const handleCredential = (idToken: string) => {
      setBusy(true)
      setError(null)
      signIn(idToken).catch((err: unknown) => {
        setBusy(false)
        const code = err instanceof ApiError ? err.code : null
        setError(
          code === 'account_inactive'
            ? 'Sua conta está inativa. Fale com um administrador.'
            : code === 'invalid_google_token'
              ? 'Não foi possível entrar com essa conta Google.'
              : 'Não foi possível entrar agora. Tente de novo.',
        )
      })
    }

    let cancelled = false
    initGoogleSignIn(handleCredential)
      .then((google) => {
        const el = containerRef.current
        if (cancelled || !el) return
        google.renderButton(el, {
          theme: 'filled_blue',
          size: 'large', // 40px de altura, dentro de uma área de toque de 44px
          shape: 'pill',
          text: 'signin_with',
          locale: 'pt-BR',
          width: Math.min(el.clientWidth || 280, 320),
        })
      })
      .catch(() => {
        if (!cancelled) setScriptFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [signIn])

  if (!googleClientId || scriptFailed) {
    return (
      <div className="signin">
        <button type="button" className="signin-fallback" disabled>
          Entrar com Google
        </button>
        <p className="signin-error" role="alert">
          {scriptFailed ? 'Não foi possível carregar o login do Google. Verifique a conexão.' : 'Login indisponível.'}
        </p>
      </div>
    )
  }

  return (
    <div className="signin">
      {/* Fica montado (só escondido) para o Google não perder o botão ao voltar de um erro. */}
      <div ref={containerRef} className="signin-google" hidden={busy} />
      {busy && <p className="signin-busy">Entrando…</p>}
      {error && (
        <p className="signin-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export default GoogleSignInButton

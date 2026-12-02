import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import type { LoginNavState } from '../auth/GoogleSignInButton'
import { CALLBACK_PATH, readGoogleCallback } from '../auth/google'
import SplashScreen from '../components/SplashScreen'

function loginErrorMessage(err: unknown): string {
  const code = err instanceof ApiError ? err.code : null
  if (code === 'account_inactive') return 'Sua conta está inativa. Fale com um administrador.'
  if (code === 'invalid_google_token') return 'Não foi possível entrar com essa conta Google.'
  return 'Não foi possível entrar agora. Tente de novo.'
}

// /login/callback: o Google devolve o usuário aqui com o ID token no fragmento.
// Confere state/nonce, troca o token pela sessão do app e volta para a home;
// o AuthGate decide entre o cadastro e a home logada.
function LoginCallbackPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  // O StrictMode roda o efeito duas vezes em dev; o state/nonce só pode ser lido uma vez.
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current) return
    handled.current = true

    const result = readGoogleCallback(window.location.hash)
    // Tira o token da barra de endereço e do histórico.
    window.history.replaceState(window.history.state, '', CALLBACK_PATH)

    const goHome = (loginError?: string) => {
      const state: LoginNavState | null = loginError ? { loginError } : null
      void navigate('/', { replace: true, state })
    }

    switch (result.kind) {
      case 'success':
        signIn(result.idToken).then(
          () => goHome(),
          (err: unknown) => goHome(loginErrorMessage(err)),
        )
        break
      case 'invalid':
        goHome('Não foi possível concluir o login. Tente de novo.')
        break
      case 'cancelled':
      case 'empty':
        goHome()
        break
    }
  }, [navigate, signIn])

  return <SplashScreen message="Entrando…" />
}

export default LoginCallbackPage

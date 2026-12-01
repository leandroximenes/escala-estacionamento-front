import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getMe, loginWithGoogle, logout, onUnauthorized, sessionToken, type User } from '../api/client'
import { AuthContext, type AuthState } from './AuthContext'
import { disableGoogleAutoSelect } from './google'

// Com token guardado, começa em 'loading' até o GET /api/me responder.
function initialState(): AuthState {
  return sessionToken.get() ? { status: 'loading' } : { status: 'anonymous' }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(initialState)

  // Qualquer 401 com token (sessão expirada ou encerrada em outro lugar)
  // volta o app para deslogado. O client.ts já apagou o token.
  useEffect(() => {
    onUnauthorized(() => setState({ status: 'anonymous' }))
    return () => onUnauthorized(null)
  }, [])

  // Ao abrir o app com token, carrega o usuário.
  useEffect(() => {
    if (!sessionToken.get()) return
    const controller = new AbortController()
    getMe(controller.signal)
      .then((user) => setState({ status: 'authenticated', user }))
      .catch(() => {
        if (controller.signal.aborted) return
        // 401 já foi tratado pelo onUnauthorized. Outros erros (sem rede,
        // backend fora): mostra deslogado, mas mantém o token para a próxima vez.
        setState({ status: 'anonymous' })
      })
    return () => controller.abort()
  }, [])

  const signIn = useCallback(async (googleIdToken: string) => {
    const user = await loginWithGoogle(googleIdToken)
    setState({ status: 'authenticated', user })
  }, [])

  const setUser = useCallback((user: User) => {
    setState({ status: 'authenticated', user })
  }, [])

  const signOut = useCallback(async () => {
    try {
      await logout()
    } catch {
      // O token local já foi apagado; a sessão no backend expira sozinha.
    }
    disableGoogleAutoSelect()
    setState({ status: 'anonymous' })
  }, [])

  const value = useMemo(() => ({ state, signIn, setUser, signOut }), [state, signIn, setUser, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

import { createContext, useContext } from 'react'
import type { User } from '../api/client'

export type AuthState =
  | { status: 'loading' } // tem token guardado e está consultando GET /api/me
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: User }

export type AuthContextValue = {
  state: AuthState
  /** Troca o ID token do Google por uma sessão do app. */
  signIn: (googleIdToken: string) => Promise<void>
  /** Atualiza o usuário em memória (ex.: depois de salvar o cadastro). */
  setUser: (user: User) => void
  /** Encerra a sessão no backend e no navegador. */
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return ctx
}

import { createContext, useContext } from 'react'
import type { ThemeKey } from './themes'

type ThemeContextValue = {
  /** O tema pintado neste aparelho. */
  current: ThemeKey
  /** Aplica para todos (só admin) e, dando certo, já pinta aqui. Rejeita se a API falhar. */
  applyForAll: (key: ThemeKey) => Promise<void>
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme precisa estar dentro de <ThemeProvider>')
  return value
}

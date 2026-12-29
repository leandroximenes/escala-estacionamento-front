import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { applyTheme, getTheme } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { ThemeContext } from './ThemeContext'
import ThemeMessage from './ThemeMessage'
import { findTheme, type ThemeKey } from './themes'

// O último tema visto neste aparelho. O index.html lê a mesma chave antes de pintar a tela.
const STORAGE_KEY = 'app_theme'

/**
 * Tema do app. Abre com o guardado no aparelho, sem esperar a rede, e consulta o que está
 * em vigor. Se for outro, quem está logado lê a mensagem ainda com as cores antigas, e elas
 * mudam no "OK"; para os demais, mudam direto. Só então o novo é guardado: quem fecha o app
 * sem tocar em "OK" vê a mensagem de novo.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { state } = useAuth()
  // null: aparelho novo, ainda sem saber o tema em vigor. Pinta o padrão, mas não o guarda.
  const [seen, setSeen] = useState<ThemeKey | null>(() => findTheme(localStorage.getItem(STORAGE_KEY))?.key ?? null)
  const [next, setNext] = useState<ThemeKey | null>(null)
  const current = seen ?? 'default'

  // Enquanto o login carrega, espera: ainda não se sabe se há a quem avisar.
  const readsMessage = state.status === 'authenticated' && state.user.profileComplete
  if (next && state.status !== 'loading' && !readsMessage) {
    setSeen(next)
    setNext(null)
  }

  const change = useCallback((key: ThemeKey) => {
    setSeen(key)
    setNext(null)
  }, [])

  useEffect(() => {
    if (seen) localStorage.setItem(STORAGE_KEY, seen)
  }, [seen])

  // Pinta o app e a barra do sistema (onde o celular permite).
  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = current
    const primary = getComputedStyle(root).getPropertyValue('--primary').trim()
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', primary)
  }, [current])

  useEffect(() => {
    const controller = new AbortController()
    getTheme(controller.signal)
      .then((key) => {
        const stored = localStorage.getItem(STORAGE_KEY)
        const theme = findTheme(key)
        // Tema que esta versão do app não tem, ou primeiro uso no aparelho: sem mensagem.
        if (!theme || stored === null) change(theme?.key ?? 'default')
        else if (theme.key !== stored) setNext(theme.key)
      })
      .catch(() => {
        // Sem rede ou API fora do ar: segue com o tema guardado.
      })
    return () => controller.abort()
  }, [change])

  const applyForAll = useCallback(
    async (key: ThemeKey) => {
      await applyTheme(key)
      change(key)
    },
    [change],
  )

  const value = useMemo(() => ({ current, applyForAll }), [current, applyForAll])
  const nextTheme = readsMessage ? findTheme(next) : undefined
  return (
    <ThemeContext.Provider value={value}>
      {children}
      {nextTheme && <ThemeMessage theme={nextTheme} onOk={() => change(nextTheme.key)} />}
    </ThemeContext.Provider>
  )
}

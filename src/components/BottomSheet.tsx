import { useEffect, useRef, type ReactNode } from 'react'
import './DatePicker.css'

type Props = {
  open: boolean
  onClose: () => void
  /** Nome acessível do painel. */
  label: string
  /** Título visível acima da lista (ex.: "Escolha o mês"). */
  title: string
  /** Passos clicáveis no topo (ex.: 2026 › dezembro). */
  crumbs?: ReactNode
  /** Ocupa a tela até perto do topo, com altura fixa: para listas que mudam de tamanho com filtros. */
  tall?: boolean
  /** No topo da tela, como a `tall`, mas da altura do conteúdo: para listas curtas. */
  top?: boolean
  children: ReactNode
}

/**
 * Painel que sobe de baixo, no mesmo visual do DatePicker. Fecha pelo ×, pela
 * tecla Esc ou tocando fora. O conteúdo só é montado enquanto está aberto.
 */
function BottomSheet({ open, onClose, label, title, crumbs, tall = false, top = false, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = dialog.current
    if (open && !d?.open) d?.showModal()
    if (!open && d?.open) d.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      className={['date-sheet', (tall || top) && 'date-sheet-top', tall && 'date-sheet-tall'].filter(Boolean).join(' ')}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
    >
      {open && (
        <>
          <header className="date-sheet-header">
            {crumbs ? (
              <nav className="date-crumbs" aria-label="Passos">
                {crumbs}
              </nav>
            ) : (
              <span />
            )}
            <button type="button" className="date-sheet-close" onClick={() => dialog.current?.close()} aria-label="Fechar">
              ×
            </button>
          </header>
          <h2 className="date-sheet-title">{title}</h2>
          <div className="date-sheet-body">{children}</div>
        </>
      )}
    </dialog>
  )
}

export default BottomSheet

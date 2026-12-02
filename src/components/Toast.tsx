import { useEffect } from 'react'
import './Toast.css'

type Props = {
  kind: 'ok' | 'error'
  text: string
  onClose: () => void
  /** Fecha sozinho depois deste tempo (ms). Sem valor, só fecha pelo ×. */
  autoCloseMs?: number
}

/** Aviso fixo no topo da tela, por cima do conteúdo, com botão × para fechar. */
function Toast({ kind, text, onClose, autoCloseMs }: Props) {
  useEffect(() => {
    if (!autoCloseMs) return
    const timer = setTimeout(onClose, autoCloseMs)
    return () => clearTimeout(timer)
  }, [text, autoCloseMs, onClose])

  return (
    <div className={`toast toast-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <span className="toast-text">{text}</span>
      <button type="button" className="toast-close" onClick={onClose} aria-label="Fechar aviso">
        ×
      </button>
    </div>
  )
}

export default Toast

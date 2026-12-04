import { useEffect, useId, useRef } from 'react'
import './ConfirmDialog.css'

type Props = {
  open: boolean
  title: string
  /** Um texto ou uma lista de parágrafos. */
  message: string | string[]
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  /** Qual botão fica destacado. 'cancel' puxa a pessoa para desistir. */
  emphasis?: 'confirm' | 'cancel'
  onConfirm: () => void
  onCancel: () => void
}

/** Modal de confirmação (no lugar do `confirm()` do navegador). Esc ou toque fora cancela. */
function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancelar',
  danger,
  emphasis = 'confirm',
  onConfirm,
  onCancel,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const messageId = useId()
  const confirmClass = emphasis === 'cancel' ? 'button-secondary' : danger ? 'button-danger' : 'button-primary'

  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      className="confirm"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      // Esc dispara "cancel"; evitamos o fechamento nativo para o estado ficar no React.
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <h2 id={titleId} className="confirm-title">
        {title}
      </h2>
      <div id={messageId} className="confirm-message">
        {(Array.isArray(message) ? message : [message]).map((m, i) => (
          <p key={i}>{m}</p>
        ))}
      </div>
      <div className="confirm-actions">
        <button
          type="button"
          className={emphasis === 'cancel' ? 'button-primary' : 'button-secondary'}
          onClick={onCancel}
          autoFocus
        >
          {cancelLabel}
        </button>
        <button type="button" className={confirmClass} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

export default ConfirmDialog

import { useEffect, useId, useRef } from 'react'
import '../components/ConfirmDialog.css'
import type { Theme } from './themes'

/** Avisa que o app vai mudar de cor. Um botão só, porque não há o que decidir; Esc vale como "OK". */
function ThemeMessage({ theme, onOk }: { theme: Theme; onOk: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const messageId = useId()

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="confirm"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onCancel={(e) => {
        e.preventDefault()
        onOk()
      }}
    >
      <h2 id={titleId} className="confirm-title">
        {theme.title}
      </h2>
      <p id={messageId} className="confirm-message">
        {theme.message}
      </p>
      <div className="confirm-actions">
        <button type="button" className="button-primary" onClick={onOk} autoFocus>
          OK
        </button>
      </div>
    </dialog>
  )
}

export default ThemeMessage

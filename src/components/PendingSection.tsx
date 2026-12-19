import type { ReactNode } from 'react'
import '../pages/PendingPage.css'

type Props = {
  title: string
  /** Linha do total, visível mesmo com a seção fechada. */
  subtitle: string
  defaultOpen?: boolean
  children: ReactNode
}

/** Sanfona das Pendências: tocar no título abre e fecha. O <details> nativo já cuida do teclado e do leitor de tela. */
function PendingSection({ title, subtitle, defaultOpen = false, children }: Props) {
  return (
    <details className="pending-section" open={defaultOpen}>
      <summary>
        <span className="pending-summary-text">
          <h2 className="pending-title">{title}</h2>
          <span className="pending-subtitle">{subtitle}</span>
        </span>
        <span className="pending-chevron" aria-hidden="true">
          ›
        </span>
      </summary>
      <div className="pending-body">{children}</div>
    </details>
  )
}

export default PendingSection

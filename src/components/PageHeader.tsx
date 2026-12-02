import { useNavigate } from 'react-router'
import './PageHeader.css'

type Props = {
  title: string
  /** Para onde o "Voltar" leva (a tela anterior na hierarquia, não o histórico). */
  backTo: string
}

/** Barra do topo das telas internas: início (casinha) | ‹ Voltar | título da tela. */
function PageHeader({ title, backTo }: Props) {
  const navigate = useNavigate()
  return (
    <header className="page-header">
      <button type="button" className="page-header-home" onClick={() => navigate('/')} aria-label="Início">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 11l9-7 9 7M5 9.5V20h5v-6h4v6h5V9.5" />
        </svg>
      </button>
      <button type="button" className="page-header-back" onClick={() => navigate(backTo)}>
        ‹ Voltar
      </button>
      <h1>{title}</h1>
    </header>
  )
}

export default PageHeader

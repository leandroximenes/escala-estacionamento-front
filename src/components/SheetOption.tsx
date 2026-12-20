import './DatePicker.css'
import './SheetOption.css'

type Props = {
  label: string
  /** Quantas vezes a pessoa serve no mês, ao lado do nome; zero não aparece. */
  count?: number
  /** Segunda linha, menor. */
  hint?: string
  selected?: boolean
  disabled?: boolean
  onClick: () => void
}

/** Uma opção da lista de um BottomSheet. */
function SheetOption({ label, count = 0, hint, selected, disabled, onClick }: Props) {
  return (
    <button
      type="button"
      className="date-option sheet-option"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
    >
      <span>
        {label}
        {count > 0 && (
          <span className="sheet-option-count" aria-label={`, ${count} no mês`}>
            {' '}
            ({count})
          </span>
        )}
      </span>
      {hint && <span className="sheet-option-hint">{hint}</span>}
    </button>
  )
}

export default SheetOption

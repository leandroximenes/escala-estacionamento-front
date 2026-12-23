import './DatePicker.css'
import './SheetOption.css'

type Props = {
  label: string
  /** Segunda linha, menor. */
  hint?: string
  selected?: boolean
  disabled?: boolean
  onClick: () => void
}

/** Uma opção da lista de um BottomSheet. */
function SheetOption({ label, hint, selected, disabled, onClick }: Props) {
  return (
    <button
      type="button"
      className="date-option sheet-option"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
    >
      <span>{label}</span>
      {hint && <span className="sheet-option-hint">{hint}</span>}
    </button>
  )
}

export default SheetOption

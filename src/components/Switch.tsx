import './Switch.css'

type Props = {
  checked: boolean
  onChange: (checked: boolean) => void
  labelledBy?: string
  describedBy?: string
  disabled?: boolean
}

/** Interruptor liga/desliga (como nas configurações do Android). O rótulo fica fora, via `labelledBy`. */
function Switch({ checked, onChange, labelledBy, describedBy, disabled }: Props) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
    </button>
  )
}

export default Switch

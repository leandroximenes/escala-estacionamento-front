import { useId } from 'react'
import './RadioOptions.css'

type Props<T extends string> = {
  options: { value: T; label: string }[]
  /** null ou '' = nada escolhido ainda. */
  value: T | '' | null | undefined
  onChange: (value: T) => void
  labelledBy: string
  describedBy?: string
  invalid?: boolean
  /** Do tamanho do texto, para ficar ao lado da pergunta. */
  compact?: boolean
}

/** Escolha de uma só opção, lado a lado: o círculo diz que é uma ou outra, e o ponto, qual está ativa. */
function RadioOptions<T extends string>({ options, value, onChange, labelledBy, describedBy, invalid, compact }: Props<T>) {
  const name = useId()
  return (
    <div
      className={compact ? 'radio-options radio-options-compact' : 'radio-options'}
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-invalid={invalid}
    >
      {options.map((o) => (
        <label key={o.value} className="radio-option">
          <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </div>
  )
}

export default RadioOptions

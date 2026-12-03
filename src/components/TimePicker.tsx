import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import BottomSheet from './BottomSheet'
import './DatePicker.css'
import './TimePicker.css'

type Props = {
  value: string // HH:MM ou '' enquanto vazio
  onChange: (value: string) => void
  /** Nome do painel, ex.: "Horário de chegada". */
  title: string
  labelledBy?: string
  describedBy?: string
  invalid?: boolean
}

const pad = (n: number) => String(n).padStart(2, '0')
const HOURS = Array.from({ length: 24 }, (_, h) => h)
const MINUTES = Array.from({ length: 60 }, (_, m) => m)

const ITEM_HEIGHT = 44 // px; igual ao alvo de toque mínimo
const VISIBLE = 5 // itens visíveis na roda (o do meio é o escolhido)
const COPIES = 9 // a lista se repete para a roda "girar" sem fim, como no despertador

type WheelProps = {
  values: number[]
  value: number
  onChange: (value: number) => void
  label: string
}

/**
 * Roda de rolagem de uma coluna (hora ou minuto). A lista é repetida algumas
 * vezes e, quando a rolagem para perto das pontas, volta em silêncio para a
 * cópia do meio: assim não existe espaço vazio antes do 00 nem depois do 59.
 */
function Wheel({ values, value, onChange, label }: WheelProps) {
  const ref = useRef<HTMLDivElement>(null)
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const n = values.length
  const middle = Math.floor(COPIES / 2)

  // Posição de rolagem que deixa o índice absoluto `i` no centro da roda.
  const topFor = (i: number) => (i - Math.floor(VISIBLE / 2)) * ITEM_HEIGHT

  // Começa na cópia do meio, já no valor atual (antes de pintar a tela). A
  // posição é calculada uma vez só, ao montar: depois quem manda é o dedo.
  const [initialTop] = useState(() => topFor(middle * n + values.indexOf(value)))
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = initialTop
  }, [initialTop])

  useEffect(() => () => clearTimeout(settleTimer.current), [])

  // Quando a rolagem para: lê o item do centro e, se estiver longe do meio,
  // pula para a mesma posição na cópia do meio (sem animação, invisível).
  const onScroll = () => {
    clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(() => {
      const el = ref.current
      if (!el) return
      const centered = Math.round(el.scrollTop / ITEM_HEIGHT) + Math.floor(VISIBLE / 2)
      const index = ((centered % n) + n) % n
      if (values[index] !== value) onChange(values[index])
      const copy = Math.floor(centered / n)
      if (copy < 2 || copy > COPIES - 3) el.scrollTop = topFor(middle * n + index)
    }, 120)
  }

  const step = (delta: number) => {
    const el = ref.current
    if (el) el.scrollBy({ top: delta * ITEM_HEIGHT, behavior: 'smooth' })
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowUp') step(-1)
    else if (e.key === 'ArrowDown') step(1)
    else return
    e.preventDefault()
  }

  return (
    <div
      ref={ref}
      className="wheel"
      style={{ height: ITEM_HEIGHT * VISIBLE }}
      onScroll={onScroll}
      onKeyDown={onKeyDown}
      tabIndex={0}
      role="spinbutton"
      aria-label={label}
      aria-valuenow={value}
      aria-valuetext={pad(value)}
      aria-valuemin={values[0]}
      aria-valuemax={values[n - 1]}
    >
      {Array.from({ length: COPIES }, (_, copy) =>
        values.map((v, i) => (
          <div
            key={`${copy}-${v}`}
            className={`wheel-item${v === value ? ' wheel-item-selected' : ''}`}
            style={{ height: ITEM_HEIGHT }}
            aria-hidden="true"
            // Tocar num número leva ele para o centro.
            onClick={() => ref.current?.scrollTo({ top: topFor(copy * n + i), behavior: 'smooth' })}
          >
            {pad(v)}
          </div>
        )),
      )}
    </div>
  )
}

/** Campo de horário: painel de baixo com duas rodas (hora : minuto), como o despertador. */
function TimePicker({ value, onChange, title, labelledBy, describedBy, invalid }: Props) {
  const valueId = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [hour, setHour] = useState(8)
  const [minute, setMinute] = useState(0)

  const open = () => {
    const m = /^(\d{2}):(\d{2})$/.exec(value)
    setHour(m ? Number(m[1]) : 8)
    setMinute(m ? Number(m[2]) : 0)
    setIsOpen(true)
  }

  const confirm = () => {
    onChange(`${pad(hour)}:${pad(minute)}`)
    setIsOpen(false)
  }

  return (
    <>
      <button
        type="button"
        className={`date-field${value ? '' : ' date-field-empty'}`}
        onClick={open}
        aria-haspopup="dialog"
        aria-labelledby={labelledBy ? `${labelledBy} ${valueId}` : valueId}
        aria-describedby={describedBy}
        aria-invalid={invalid}
      >
        <svg className="date-field-icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        <span id={valueId}>{value || 'Selecione o horário'}</span>
      </button>

      <BottomSheet open={isOpen} onClose={() => setIsOpen(false)} label={title} title={title}>
        <div className="wheels">
          <Wheel values={HOURS} value={hour} onChange={setHour} label="Hora" />
          <span className="wheels-colon" aria-hidden="true">
            :
          </span>
          <Wheel values={MINUTES} value={minute} onChange={setMinute} label="Minutos" />
        </div>
        <div className="wheels-actions">
          <button type="button" className="button-link" onClick={() => setIsOpen(false)}>
            Cancelar
          </button>
          <button type="button" className="button-primary" onClick={confirm}>
            OK
          </button>
        </div>
      </BottomSheet>
    </>
  )
}

export default TimePicker

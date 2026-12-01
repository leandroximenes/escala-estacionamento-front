import { useEffect, useId, useRef, useState } from 'react'
import './DatePicker.css'

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]
const OLDEST_YEAR = 1900

type Step = 'year' | 'month' | 'day'
type DateParts = { year: number; month: number; day: number }

function parseISO(value: string): DateParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return m ? { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) } : null
}

function toISO(year: number, month: number, day: number): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${year}-${pad(month)}-${pad(day)}`
}

/** Leva o item escolhido para o meio da lista quando o passo aparece. */
const centerInView = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'center' })

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

type Props = {
  value: string // YYYY-MM-DD ou '' enquanto vazio
  onChange: (value: string) => void
  title: string
  labelledBy?: string
  describedBy?: string
  invalid?: boolean
}

/**
 * Campo de data que abre um painel de baixo em três passos: ano → mês → dia.
 * Não permite datas futuras.
 */
function DatePicker({ value, onChange, title, labelledBy, describedBy, invalid }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const valueId = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [step, setStep] = useState<Step>('year')
  const [year, setYear] = useState<number | null>(null)
  const [month, setMonth] = useState<number | null>(null)
  const [now] = useState(() => new Date()) // "hoje" fixo enquanto a tela está aberta
  const thisYear = now.getFullYear()
  const thisMonth = now.getMonth() + 1

  const selected = parseISO(value)

  useEffect(() => {
    if (isOpen && !dialog.current?.open) dialog.current?.showModal()
  }, [isOpen])

  const open = () => {
    // Com data escolhida, abre direto nos dias daquele mês; o topo permite voltar.
    setYear(selected?.year ?? null)
    setMonth(selected?.month ?? null)
    setStep(selected ? 'day' : 'year')
    setIsOpen(true)
  }

  const close = () => dialog.current?.close()

  const pickYear = (y: number) => {
    setYear(y)
    if (y === thisYear && month !== null && month > thisMonth) setMonth(null)
    setStep('month')
  }

  const pickMonth = (m: number) => {
    setMonth(m)
    setStep('day')
  }

  const pickDay = (d: number) => {
    if (year === null || month === null) return
    onChange(toISO(year, month, d))
    close()
  }

  const isFuture = (y: number, m: number, d = 1) =>
    y > thisYear || (y === thisYear && (m > thisMonth || (m === thisMonth && d > now.getDate())))

  const heading = { year: 'Escolha o ano', month: 'Escolha o mês', day: 'Escolha o dia' }[step]

  return (
    <>
      <button
        type="button"
        className={`date-field${selected ? '' : ' date-field-empty'}`}
        onClick={open}
        aria-haspopup="dialog"
        aria-labelledby={labelledBy ? `${labelledBy} ${valueId}` : valueId}
        aria-describedby={describedBy}
        aria-invalid={invalid}
      >
        <svg className="date-field-icon" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
        <span id={valueId}>
          {selected ? `${selected.day} de ${MONTHS[selected.month - 1]} de ${selected.year}` : 'Selecione a data'}
        </span>
      </button>

      <dialog
        ref={dialog}
        className="date-sheet"
        aria-label={title}
        onClose={() => setIsOpen(false)}
        // Toque fora do painel (no fundo escurecido) fecha sem alterar.
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        {isOpen && (
          <>
            <header className="date-sheet-header">
              <nav className="date-crumbs" aria-label="Passos">
                <button
                  type="button"
                  className="date-crumb"
                  aria-current={step === 'year' ? 'step' : undefined}
                  onClick={() => setStep('year')}
                >
                  {year ?? 'Ano'}
                </button>
                <span aria-hidden="true">›</span>
                <button
                  type="button"
                  className="date-crumb"
                  aria-current={step === 'month' ? 'step' : undefined}
                  disabled={year === null}
                  onClick={() => setStep('month')}
                >
                  {month === null ? 'Mês' : MONTHS[month - 1]}
                </button>
                <span aria-hidden="true">›</span>
                <span className="date-crumb" aria-current={step === 'day' ? 'step' : undefined}>
                  Dia
                </span>
              </nav>
              <button type="button" className="date-sheet-close" onClick={close} aria-label="Fechar">
                ×
              </button>
            </header>

            <h2 className="date-sheet-title">{heading}</h2>

            <div className="date-sheet-body">
              {step === 'year' && (
                <div className="date-list">
                  {range(OLDEST_YEAR, thisYear)
                    .reverse()
                    .map((y) => (
                      <button
                        key={y}
                        type="button"
                        className="date-option"
                        aria-pressed={y === year}
                        onClick={() => pickYear(y)}
                        ref={y === year ? centerInView : undefined}
                      >
                        {y}
                      </button>
                    ))}
                </div>
              )}

              {step === 'month' && year !== null && (
                <div className="date-list">
                  {range(1, 12).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="date-option"
                      aria-pressed={m === month}
                      disabled={isFuture(year, m)}
                      ref={m === month ? centerInView : undefined}
                      onClick={() => pickMonth(m)}
                    >
                      {MONTHS[m - 1]}
                    </button>
                  ))}
                </div>
              )}

              {step === 'day' && year !== null && month !== null && (
                <div className="date-list">
                  {range(1, new Date(year, month, 0).getDate()).map((d) => (
                    <button
                      key={d}
                      type="button"
                      className="date-option"
                      aria-label={`${d} de ${MONTHS[month - 1]} de ${year}`}
                      aria-pressed={selected?.year === year && selected.month === month && selected.day === d}
                      disabled={isFuture(year, month, d)}
                      ref={selected?.year === year && selected.month === month && selected.day === d ? centerInView : undefined}
                      onClick={() => pickDay(d)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </dialog>
    </>
  )
}

export default DatePicker

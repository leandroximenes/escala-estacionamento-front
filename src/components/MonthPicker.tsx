import { useId, useState } from 'react'
import BottomSheet from './BottomSheet'
import { FIRST_SCHEDULE_YEAR, MONTH_NAMES, monthTitle, yearMonthKey } from './scheduleFormat'
import './DatePicker.css'

export type YearMonth = { year: number; month: number }

type Props = {
  value: YearMonth | null
  onChange: (value: YearMonth) => void
  /** Meses já cadastrados, no formato "YYYY-MM": aparecem desabilitados. */
  taken?: Set<string>
  /** Só mostra o valor, sem abrir o painel (edição do mês). */
  readOnly?: boolean
  labelledBy?: string
  describedBy?: string
  invalid?: boolean
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

/** Campo de mês/ano da escala: painel de baixo em dois passos, ano → mês. */
function MonthPicker({ value, onChange, taken, readOnly, labelledBy, describedBy, invalid }: Props) {
  const valueId = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [step, setStep] = useState<'year' | 'month'>('year')
  const [year, setYear] = useState<number | null>(null)
  const [lastYear] = useState(() => new Date().getFullYear() + 1)

  const open = () => {
    setYear(value?.year ?? null)
    setStep(value ? 'month' : 'year')
    setIsOpen(true)
  }

  const pickMonth = (m: number) => {
    if (year === null) return
    onChange({ year, month: m })
    setIsOpen(false)
  }

  const label = value ? monthTitle(value.year, value.month) : 'Selecione o mês'

  return (
    <>
      <button
        type="button"
        className={`date-field${value ? '' : ' date-field-empty'}`}
        onClick={open}
        disabled={readOnly}
        aria-haspopup="dialog"
        aria-labelledby={labelledBy ? `${labelledBy} ${valueId}` : valueId}
        aria-describedby={describedBy}
        aria-invalid={invalid}
      >
        <svg className="date-field-icon" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
        <span id={valueId}>{label}</span>
      </button>

      <BottomSheet
        open={isOpen}
        onClose={() => setIsOpen(false)}
        label="Mês da escala"
        title={step === 'year' ? 'Escolha o ano' : 'Escolha o mês'}
        crumbs={
          <>
            <button
              type="button"
              className="date-crumb"
              aria-current={step === 'year' ? 'step' : undefined}
              onClick={() => setStep('year')}
            >
              {year ?? 'Ano'}
            </button>
            <span aria-hidden="true">›</span>
            <span className="date-crumb" aria-current={step === 'month' ? 'step' : undefined}>
              Mês
            </span>
          </>
        }
      >
        {step === 'year' && (
          <div className="date-list">
            {range(FIRST_SCHEDULE_YEAR, lastYear).map((y) => (
              <button
                key={y}
                type="button"
                className="date-option"
                aria-pressed={y === year}
                onClick={() => {
                  setYear(y)
                  setStep('month')
                }}
              >
                {y}
              </button>
            ))}
          </div>
        )}

        {step === 'month' && year !== null && (
          <div className="date-list">
            {range(1, 12).map((m) => {
              const isTaken = taken?.has(yearMonthKey(year, m)) ?? false
              return (
                <button
                  key={m}
                  type="button"
                  className="date-option"
                  aria-pressed={value?.year === year && value.month === m}
                  disabled={isTaken}
                  aria-label={isTaken ? `${MONTH_NAMES[m - 1]}, já cadastrado` : undefined}
                  onClick={() => pickMonth(m)}
                >
                  {MONTH_NAMES[m - 1]}
                  {isTaken && ' · já cadastrado'}
                </button>
              )
            })}
          </div>
        )}
      </BottomSheet>
    </>
  )
}

export default MonthPicker

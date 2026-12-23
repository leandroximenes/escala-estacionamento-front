import { useEffect, useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ApiError, createEvent, getMonth, updateEvent, type FieldErrors, type Month } from '../api/client'
import TimePicker from './TimePicker'
import { addDays, daysInMonth, monthTitle, shortDate, splitDateTime, toISODate } from './scheduleFormat'
import '../pages/MonthsPage.css'

/**
 * Eventos que se repetem todo mês: um toque preenche o nome, os horários e
 * o tamanho do time padrão. Tudo continua editável depois.
 */
/** Tamanho do time com que um evento novo começa (mínimo e máximo). */
const DEFAULT_TEAM = 4

const SUGGESTIONS = [
  { name: '1ª Celebração de Domingo', arrive: '07:30', leave: '10:45', min: DEFAULT_TEAM, max: DEFAULT_TEAM },
  { name: '2ª Celebração de Domingo', arrive: '10:30', leave: '13:30', min: DEFAULT_TEAM, max: DEFAULT_TEAM },
]

/** Limite do tamanho do time aceito pela API. */
const MAX_TEAM = 99

/** Erro local de um limite do time ("" = vazio); undefined quando está certo. */
function teamSizeError(value: string): string | undefined {
  if (value.trim() === '') return 'required'
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= MAX_TEAM ? undefined : 'invalid'
}

const MESSAGES: Record<string, Record<string, string>> = {
  name: { required: 'Informe o nome do evento.', invalid: 'Use no máximo 255 caracteres.' },
  day: { required: 'Escolha o dia.', invalid: 'Dia inválido.', out_of_month: 'O dia precisa ser deste mês.' },
  arrive: { required: 'Escolha o horário de chegada.', invalid: 'Horário inválido.' },
  leave: {
    required: 'Escolha o horário de saída.',
    invalid: 'Horário inválido.',
    before_arrival: 'A saída precisa ser depois da chegada.',
  },
  minVolunteers: { required: 'Informe o mínimo.', invalid: `Use um número de 1 a ${MAX_TEAM}.` },
  maxVolunteers: {
    required: 'Informe o máximo.',
    invalid: `Use um número de 1 a ${MAX_TEAM}.`,
    below_min: 'O máximo não pode ser menor que o mínimo.',
  },
}

type Props = {
  monthId: number
  /** null = evento novo. */
  eventId: number | null
  onSaved: () => void | Promise<void>
  /** Presente quando o formulário abre dentro de outra tela: mostra "Cancelar" e dispensa o mês e os pré-definidos. */
  onCancel?: () => void
}

/**
 * Criar ou editar um evento: nome, dia, chegada, saída e tamanho do time.
 * Saída antes da chegada = dia seguinte (ex.: Ano Novo, 22:00 → 01:00).
 */
function EventForm({ monthId, eventId: editingId, onSaved, onCancel }: Props) {
  const navigate = useNavigate()
  const formId = useId()

  const [month, setMonth] = useState<Month | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [name, setName] = useState('')
  const [day, setDay] = useState('') // YYYY-MM-DD
  const [arrive, setArrive] = useState('') // HH:MM
  const [leave, setLeave] = useState('') // HH:MM
  // Tamanho do time, como digitado (o padrão num evento novo).
  const [minTeam, setMinTeam] = useState(String(DEFAULT_TEAM))
  const [maxTeam, setMaxTeam] = useState(String(DEFAULT_TEAM))
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const ctrl = new AbortController()
    getMonth(monthId, ctrl.signal)
      .then((m) => {
        setMonth(m)
        if (editingId === null) return
        const ev = m.events.find((e) => e.id === editingId)
        if (!ev) return setNotFound(true)
        // A edição separa de novo dia e horários.
        const a = splitDateTime(ev.arrivesAt)
        setName(ev.name)
        setDay(a.date)
        setArrive(a.time)
        setLeave(splitDateTime(ev.leavesAt).time)
        setMinTeam(String(ev.minVolunteers))
        setMaxTeam(String(ev.maxVolunteers))
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return setNotFound(true)
        if (!ctrl.signal.aborted) setLoadError(true)
        if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
      })
    return () => ctrl.abort()
  }, [monthId, editingId, navigate])

  // Saída antes da chegada (comparando "HH:MM" como texto) termina no dia seguinte.
  const nextDay = !!day && !!arrive && !!leave && leave < arrive
  const leaveDate = day && nextDay ? addDays(day, 1) : day

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const local: FieldErrors = {}
    if (!day) local.day = 'required'
    if (!arrive) local.arrive = 'required'
    if (!leave) local.leave = 'required'
    local.minVolunteers = teamSizeError(minTeam)
    local.maxVolunteers = teamSizeError(maxTeam)
    if (!local.minVolunteers && !local.maxVolunteers && Number(maxTeam) < Number(minTeam)) {
      local.maxVolunteers = 'below_min'
    }
    if (Object.values(local).some(Boolean)) {
      setErrors(local)
      return
    }
    setSaving(true)
    setErrors({})
    setFormError(null)
    // Clássico enquanto o nome for o de um pré-definido (a mesma condição que
    // destaca o botão): é o que agrupa as celebrações por domingo na tela de
    // disponibilidade.
    const classic = SUGGESTIONS.some((s) => s.name === name.trim())
    const input = {
      name,
      arrivesAt: `${day}T${arrive}`,
      leavesAt: `${leaveDate}T${leave}`,
      classic,
      minVolunteers: Number(minTeam),
      maxVolunteers: Number(maxTeam),
    }
    try {
      if (editingId !== null) await updateEvent(monthId, editingId, input)
      else await createEvent(monthId, input)
      await onSaved()
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        const f = err.fields
        // A API fala em arrivesAt/leavesAt; a tela separa dia e horários.
        setErrors({
          name: f.name,
          day: f.arrivesAt === 'out_of_month' ? 'out_of_month' : undefined,
          arrive: f.arrivesAt && f.arrivesAt !== 'out_of_month' ? f.arrivesAt : undefined,
          leave: f.leavesAt,
          minVolunteers: f.minVolunteers,
          maxVolunteers: f.maxVolunteers,
        })
      } else if (err instanceof ApiError && err.status === 404) {
        setFormError('Este evento não foi encontrado. Volte para o mês e recarregue.')
      } else if (!(err instanceof ApiError && err.status === 401)) {
        setFormError('Não foi possível salvar agora. Tente de novo.')
      }
      setSaving(false)
    }
  }

  const fieldError = (field: string) => {
    const code = errors[field]
    return code ? (
      <p className="sched-field-error" id={`${formId}-${field}-error`} role="alert">
        {MESSAGES[field]?.[code] ?? 'Valor inválido.'}
      </p>
    ) : null
  }
  const describedBy = (field: string) => (errors[field] ? `${formId}-${field}-error` : undefined)

  return (
    <>
      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar. Tente de novo.
        </p>
      )}
      {notFound && <p className="sched-muted">Evento não encontrado.</p>}
      {!month && !loadError && !notFound && <p className="sched-muted">Carregando…</p>}

      {onCancel && (loadError || notFound) && (
        <button type="button" className="button-secondary" onClick={onCancel}>
          Voltar ao time
        </button>
      )}

      {month && !notFound && (
        <form className="sched-section" onSubmit={submit} noValidate>
          {!onCancel && <p className="sched-muted">{monthTitle(month.year, month.month)}</p>}

          <section className="sched-card">
            {/* Atalhos: coluna da esquerda ocupa as duas linhas (como célula mesclada). */}
            {!onCancel && (
              <div className="sched-presets" role="group" aria-labelledby={`${formId}-presets`}>
                <div className="sched-presets-label" id={`${formId}-presets`}>
                  <strong>Pré-definidos</strong>
                  <span>preenche nome, horários e time</span>
                </div>
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    className="sched-preset"
                    aria-pressed={name === s.name}
                    onClick={() => {
                      setName(s.name)
                      setArrive(s.arrive)
                      setLeave(s.leave)
                      setMinTeam(String(s.min))
                      setMaxTeam(String(s.max))
                    }}
                  >
                    <span className="sched-preset-name">{s.name}</span>
                    <span className="sched-preset-time">
                      {s.arrive} às {s.leave}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="sched-field">
              <label htmlFor={`${formId}-name`}>Nome</label>
              <input
                id={`${formId}-name`}
                type="text"
                value={name}
                maxLength={255}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Cantata de Natal"
                aria-invalid={!!errors.name}
                aria-describedby={describedBy('name')}
              />
              {fieldError('name')}
            </div>

            {/* Calendário nativo, limitado ao mês do formulário: mostra o dia da semana. */}
            <label className="sched-field">
              <span>Dia</span>
              <input
                type="date"
                value={day}
                onChange={(e) => setDay(e.target.value)}
                min={toISODate(month.year, month.month, 1)}
                max={toISODate(month.year, month.month, daysInMonth(month.year, month.month))}
                aria-invalid={!!errors.day}
                aria-describedby={describedBy('day')}
              />
              {fieldError('day')}
            </label>

            <div className="sched-field">
              <span id={`${formId}-arrive`}>Chegada</span>
              <TimePicker
                value={arrive}
                onChange={setArrive}
                title="Horário de chegada"
                labelledBy={`${formId}-arrive`}
                describedBy={describedBy('arrive')}
                invalid={!!errors.arrive}
              />
              {fieldError('arrive')}
            </div>

            <div className="sched-field">
              <span id={`${formId}-leave`}>Saída</span>
              <TimePicker
                value={leave}
                onChange={setLeave}
                title="Horário de saída"
                labelledBy={`${formId}-leave`}
                describedBy={describedBy('leave')}
                invalid={!!errors.leave}
              />
              {nextDay && <p className="sched-field-hint">Termina no dia seguinte ({shortDate(leaveDate)}).</p>}
              {fieldError('leave')}
            </div>

            {/* Tamanho do time, contando o coordenador: mínimo e máximo lado a lado. */}
            <div className="sched-team" role="group" aria-labelledby={`${formId}-team`}>
              <span className="sched-team-label" id={`${formId}-team`}>
                Voluntários no time
              </span>
              <label className="sched-field">
                <span>Mínimo</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_TEAM}
                  value={minTeam}
                  onChange={(e) => setMinTeam(e.target.value)}
                  aria-invalid={!!errors.minVolunteers}
                  aria-describedby={describedBy('minVolunteers')}
                />
                {fieldError('minVolunteers')}
              </label>
              <label className="sched-field">
                <span>Máximo</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_TEAM}
                  value={maxTeam}
                  onChange={(e) => setMaxTeam(e.target.value)}
                  aria-invalid={!!errors.maxVolunteers}
                  aria-describedby={describedBy('maxVolunteers')}
                />
                {fieldError('maxVolunteers')}
              </label>
            </div>
          </section>

          {formError && (
            <p className="sched-error" role="alert">
              {formError}
            </p>
          )}

          <div className="sched-actions">
            <button type="submit" className="button-primary" disabled={saving}>
              {saving ? 'Salvando…' : onCancel ? 'Salvar evento' : 'Salvar'}
            </button>
            {onCancel && (
              <button type="button" className="button-secondary" disabled={saving} onClick={onCancel}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      )}
    </>
  )
}

export default EventForm

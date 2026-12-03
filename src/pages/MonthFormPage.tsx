import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  ApiError,
  createMonth,
  getMonth,
  listMonths,
  updateMonth,
  type AnswerType,
  type FieldErrors,
} from '../api/client'
import MonthPicker, { type YearMonth } from '../components/MonthPicker'
import PageHeader from '../components/PageHeader'
import {
  addDays,
  daysInMonth,
  defaultVoting,
  FIRST_SCHEDULE_YEAR,
  monthTitle,
  toISODate,
  yearMonthKey,
} from '../components/scheduleFormat'
import './MonthsPage.css'

/** Uma linha de pergunta na tela. `key` identifica a linha; `id` só existe se já está salva. */
type QuestionRow = { key: string; id?: number; text: string; answerType: AnswerType | '' }

const MESSAGES: Record<string, Record<string, string>> = {
  month: { required: 'Escolha o mês.', invalid: 'Mês inválido.', month_exists: 'Esse mês já está cadastrado.' },
  votingStartsOn: { required: 'Informe o início da votação.', invalid: 'Data inválida.' },
  votingEndsOn: {
    required: 'Informe o término da votação.',
    invalid: 'Data inválida.',
    before_start: 'O término não pode ser antes do início.',
  },
  text: { required: 'Escreva a pergunta.', invalid: 'Use no máximo 255 caracteres.' },
  answerType: { required: 'Escolha o tipo de resposta.', invalid: 'Tipo inválido.' },
}

const message = (field: string, code: string | undefined) =>
  code ? (MESSAGES[field]?.[code] ?? 'Valor inválido.') : undefined

/**
 * /meses/novo e /meses/:id/editar: mês/ano, votação e perguntas extras, salvos
 * juntos. Sem rascunho: sair sem salvar descarta tudo.
 */
function MonthFormPage() {
  const { id } = useParams()
  const monthId = id ? Number(id) : null
  const editing = monthId !== null
  const navigate = useNavigate()
  const formId = useId()

  const [loaded, setLoaded] = useState(!editing)
  const [loadError, setLoadError] = useState(false)
  const [taken, setTaken] = useState<Set<string>>(new Set())
  const [yearMonth, setYearMonth] = useState<YearMonth | null>(null)
  const [votingStartsOn, setVotingStartsOn] = useState('')
  const [votingEndsOn, setVotingEndsOn] = useState('')
  const [questions, setQuestions] = useState<QuestionRow[]>([])
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const nextKey = useRef(0)
  const [lastYear] = useState(() => new Date().getFullYear() + 1) // fixo enquanto a tela está aberta

  useEffect(() => {
    const ctrl = new AbortController()
    const onError = (err: unknown) => {
      if (!ctrl.signal.aborted) setLoadError(true)
      if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
    }
    if (monthId !== null) {
      getMonth(monthId, ctrl.signal)
        .then((m) => {
          setYearMonth({ year: m.year, month: m.month })
          setVotingStartsOn(m.votingStartsOn)
          setVotingEndsOn(m.votingEndsOn)
          setQuestions(m.questions.map((q) => ({ key: `saved-${q.id}`, ...q })))
          setLoaded(true)
        })
        .catch(onError)
    } else {
      // Na criação, os meses já cadastrados aparecem desabilitados.
      listMonths(ctrl.signal)
        .then((list) => setTaken(new Set(list.map((m) => yearMonthKey(m.year, m.month)))))
        .catch(onError)
    }
    return () => ctrl.abort()
  }, [monthId, navigate])

  const pickMonth = (ym: YearMonth) => {
    setYearMonth(ym)
    // Votação padrão: a semana antes do mês. O admin pode mudar depois.
    const v = defaultVoting(ym.year, ym.month)
    setVotingStartsOn(v.votingStartsOn)
    setVotingEndsOn(v.votingEndsOn)
  }

  const addQuestion = () => {
    nextKey.current += 1
    setQuestions((qs) => [...qs, { key: `new-${nextKey.current}`, text: '', answerType: '' }])
  }

  const changeQuestion = (key: string, change: Partial<QuestionRow>) =>
    setQuestions((qs) => qs.map((q) => (q.key === key ? { ...q, ...change } : q)))

  // Só linhas novas podem sair: nada salvo é excluído.
  const removeQuestion = (key: string) => setQuestions((qs) => qs.filter((q) => q.key !== key))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!yearMonth) {
      setErrors({ month: 'required' })
      return
    }
    setSaving(true)
    setErrors({})
    setFormError(null)
    // A posição enviada é a da tela, então o erro "questions.<i>" aponta para a linha i.
    const payload = {
      votingStartsOn,
      votingEndsOn,
      questions: questions.map((q) => ({
        ...(q.id !== undefined && { id: q.id }),
        text: q.text,
        answerType: q.answerType as AnswerType,
      })),
    }
    try {
      const saved =
        monthId !== null ? await updateMonth(monthId, payload) : await createMonth({ ...yearMonth, ...payload })
      navigate(`/meses/${saved.id}`, { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setErrors({ ...err.fields, month: err.fields.month ?? err.fields.year })
      } else if (err instanceof ApiError && err.code === 'month_exists') {
        setErrors({ month: 'month_exists' })
      } else if (err instanceof ApiError && err.status === 404) {
        setFormError('Este mês (ou uma das perguntas) não foi encontrado. Recarregue a tela.')
      } else if (!(err instanceof ApiError && err.status === 401)) {
        setFormError('Não foi possível salvar agora. Tente de novo.')
      }
      setSaving(false)
    }
  }

  // Faixa das datas de votação: de 2 meses antes até o fim do mês da escala.
  const votingMin = yearMonth
    ? addDays(toISODate(yearMonth.year, yearMonth.month, 1), -62)
    : `${FIRST_SCHEDULE_YEAR - 1}-01-01`
  const votingMax = yearMonth
    ? toISODate(yearMonth.year, yearMonth.month, daysInMonth(yearMonth.year, yearMonth.month))
    : `${lastYear}-12-31`

  const fieldError = (field: string, errorId: string, code = errors[field]) => {
    const text = message(field, code)
    return text ? (
      <p className="sched-field-error" id={errorId} role="alert">
        {text}
      </p>
    ) : null
  }

  const title = editing ? (yearMonth ? `Editar ${monthTitle(yearMonth.year, yearMonth.month)}` : 'Editar formulário') : 'Novo formulário'

  return (
    <main className="sched">
      <PageHeader title={title} backTo={editing ? `/meses/${monthId}` : '/meses'} />

      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar. Tente de novo.
        </p>
      )}
      {!loaded && !loadError && <p className="sched-muted">Carregando…</p>}

      {loaded && (
        <form className="sched-section" onSubmit={submit} noValidate>
          <section className="sched-card">
            <div className="sched-field">
              <span id={`${formId}-month`}>Mês/ano</span>
              <MonthPicker
                value={yearMonth}
                onChange={pickMonth}
                taken={taken}
                readOnly={editing}
                labelledBy={`${formId}-month`}
                describedBy={errors.month ? `${formId}-month-error` : undefined}
                invalid={!!errors.month}
              />
              {fieldError('month', `${formId}-month-error`)}
            </div>

            {/* Calendário nativo do celular: mostra o dia da semana de cada data. */}
            <label className="sched-field">
              <span>Início da votação</span>
              <input
                type="date"
                value={votingStartsOn}
                onChange={(e) => setVotingStartsOn(e.target.value)}
                min={votingMin}
                max={votingMax}
                aria-invalid={!!errors.votingStartsOn}
                aria-describedby={errors.votingStartsOn ? `${formId}-start-error` : undefined}
              />
              {fieldError('votingStartsOn', `${formId}-start-error`)}
            </label>

            <label className="sched-field">
              <span>Término da votação</span>
              <input
                type="date"
                value={votingEndsOn}
                onChange={(e) => setVotingEndsOn(e.target.value)}
                min={votingMin}
                max={votingMax}
                aria-invalid={!!errors.votingEndsOn}
                aria-describedby={errors.votingEndsOn ? `${formId}-end-error` : undefined}
              />
              {fieldError('votingEndsOn', `${formId}-end-error`)}
            </label>
          </section>

          <section className="sched-card">
            <h2>Perguntas extras</h2>
            <p className="sched-examples">
              Ex.: <em>Pode servir 2 vezes este mês?</em> · <em>Vem de carro próprio?</em>
            </p>

            {questions.map((q, i) => {
              const textKey = `questions.${i}.text`
              const typeKey = `questions.${i}.answerType`
              const rowId = `${formId}-q-${q.key}`
              return (
                <div key={q.key} className="sched-question">
                  <div className="sched-question-top">
                    <label className="sched-field">
                      <span>Pergunta {i + 1}</span>
                      <textarea
                        rows={2}
                        value={q.text}
                        maxLength={255}
                        onChange={(e) => changeQuestion(q.key, { text: e.target.value })}
                        aria-invalid={!!errors[textKey]}
                        aria-describedby={errors[textKey] ? `${rowId}-text-error` : undefined}
                      />
                    </label>
                    {q.id === undefined && (
                      <button
                        type="button"
                        className="sched-remove"
                        onClick={() => removeQuestion(q.key)}
                        aria-label={`Retirar pergunta ${i + 1}`}
                      >
                        ×
                      </button>
                    )}
                  </div>
                  {fieldError('text', `${rowId}-text-error`, errors[textKey])}

                  <span className="sched-field-label" id={`${rowId}-type`}>
                    Tipo de resposta:
                  </span>
                  <div
                    className="sched-segmented"
                    role="group"
                    aria-labelledby={`${rowId}-type`}
                    aria-invalid={!!errors[typeKey]}
                  >
                    <button
                      type="button"
                      aria-pressed={q.answerType === 'yes_no'}
                      onClick={() => changeQuestion(q.key, { answerType: 'yes_no' })}
                    >
                      Sim/não
                    </button>
                    <button
                      type="button"
                      aria-pressed={q.answerType === 'text'}
                      onClick={() => changeQuestion(q.key, { answerType: 'text' })}
                    >
                      Texto
                    </button>
                  </div>
                  {fieldError('answerType', `${rowId}-type-error`, errors[typeKey])}
                </div>
              )
            })}

            <button type="button" className="button-secondary sched-add" onClick={addQuestion}>
              + Adicionar pergunta
            </button>
          </section>

          {formError && (
            <p className="sched-error" role="alert">
              {formError}
            </p>
          )}

          <div className="sched-actions">
            <button type="submit" className="button-primary" disabled={saving}>
              {saving ? 'Salvando…' : editing ? 'Salvar' : 'Criar formulário'}
            </button>
          </div>
        </form>
      )}
    </main>
  )
}

export default MonthFormPage

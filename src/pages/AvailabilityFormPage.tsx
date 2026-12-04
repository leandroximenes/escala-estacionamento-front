import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  ApiError,
  getAvailability,
  getPeople,
  saveAvailability,
  type AvailabilityForm,
  type FieldErrors,
  type MentionPerson,
  type Question,
  type RuleTextError,
} from '../api/client'
import { useAuth } from '../auth/AuthContext'
import ConfirmDialog from '../components/ConfirmDialog'
import MentionTextarea from '../components/MentionTextarea'
import PageHeader from '../components/PageHeader'
import RuleText from '../components/RuleText'
import { RULE_MAX_LENGTH, RULE_TEXT_ERRORS, ruleLength } from '../components/ruleMentions'
import { availabilityRows, type AvailabilityRow } from '../components/availabilityRows'
import { dayMonth, monthTitle } from '../components/scheduleFormat'
import type { AvailabilitySavedState } from './AvailabilityListPage'
import './MonthsPage.css'
import './AvailabilityPage.css'

const ALL_QUESTION = 'Pode servir em todos os eventos do mês?'

// Na tela do voluntário a proposta de regra se chama "pedido"; na API continua `ruleProposal`.
const REQUEST_LINK = 'Tem algum pedido para a escala deste mês?'
const REQUEST_LABEL = 'Pedido para o coordenador'
const REQUEST_PLACEHOLDER = 'Algo pontual para este mês.\nEx.: Servir junto com @Fred'
const REQUEST_SENT = 'Seu pedido foi enviado ao coordenador.'
// O pedido precisa citar alguém: sem menção, a regra aprovada fica sem ligação com uma pessoa.
const REQUEST_MENTION_REQUIRED = 'Cite pelo menos uma pessoa com @, inclusive você, se o pedido for seu.'
// Pop-up antes de abrir o campo: o recurso existe, mas é para usar de vez em quando.
const REQUEST_DIALOG = {
  title: 'Antes de fazer um pedido 💛',
  message: [
    'Pedidos são bem-vindos quando o mês traz algo especial, como escolher um período em um dia específico.',
    'Mas cada pedido é mais uma peça no quebra-cabeça da escala, e quem acaba cobrindo a diferença costuma ser outro amigo do time. Por isso, guarde os pedidos para quando forem realmente importantes.',
  ],
  cancel: 'Agora não',
  confirm: 'Fazer um pedido',
}

const MESSAGES = {
  availableAll: 'Responda se pode servir em todos os eventos.',
  unavailableRequired: 'Marque pelo menos um evento em que não pode, ou escolha "Sim".',
  unavailableInvalid: 'Algum evento mudou neste formulário. Recarregue a tela e marque de novo.',
  answerRequired: 'Responda esta pergunta.',
  answerInvalid: (q: Question) => (q.answerType === 'text' ? 'Use no máximo 255 caracteres.' : 'Escolha Sim ou Não.'),
}

const answerKey = (questionId: number) => `answers.${questionId}`

/** Texto de uma resposta para a visualização simples. */
const answerText = (q: Question, value: string | undefined) =>
  value === undefined ? '—' : q.answerType === 'yes_no' ? (value === 'yes' ? 'Sim' : 'Não') : value

/** Validação local, igual à do backend, para mostrar os erros sem ida à API. */
function validate(
  form: AvailabilityForm,
  availableAll: boolean | null,
  unavailable: Set<number>,
  answers: Record<number, string>,
  proposal: string,
): FieldErrors {
  const errs: FieldErrors = {}
  if (ruleLength(proposal) > RULE_MAX_LENGTH) errs.ruleProposal = 'too_long'
  else if (proposal.trim() && !/@\[\d+\]/.test(proposal)) errs.ruleProposal = 'mention_required'
  if (availableAll === null) errs.availableAll = 'required'
  if (availableAll === false && unavailable.size === 0) errs.unavailableEventIds = 'required'
  for (const q of form.questions) {
    const v = (answers[q.id] ?? '').trim()
    if (!v) errs[answerKey(q.id)] = 'required'
    else if (q.answerType === 'text' && [...v].length > 255) errs[answerKey(q.id)] = 'invalid'
  }
  return errs
}

/**
 * /disponibilidade/:monthId: o usuário responde o formulário do mês.
 * Com a votação aberta, é um formulário; fora dela, uma visualização simples.
 */
function AvailabilityFormPage() {
  const { monthId: param } = useParams()
  const monthId = Number(param)
  const navigate = useNavigate()
  const formId = useId()
  const { state: auth } = useAuth()
  const userId = auth.status === 'authenticated' ? auth.user.id : null

  // undefined = carregando; null = não encontrado
  const [form, setForm] = useState<AvailabilityForm | null | undefined>(undefined)
  const [loadError, setLoadError] = useState(false)
  const [reload, setReload] = useState(0)

  // Estado do formulário: modelo de exclusão (marca o que NÃO pode).
  const [availableAll, setAvailableAll] = useState<boolean | null>(null)
  const [unavailable, setUnavailable] = useState<Set<number>>(new Set())
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  // Proposta de regra, já no formato gravado (`@[id]`); "" = sem proposta.
  const [proposal, setProposal] = useState('')
  // Campo do pedido visível? Começa aberto só quando já há pedido aguardando decisão.
  const [requestOpen, setRequestOpen] = useState(false)
  // Aberto pelo pop-up (e não por já existir pedido): leva o cursor para o campo.
  const [requestFocus, setRequestFocus] = useState(false)
  const [requestDialog, setRequestDialog] = useState(false)
  // Pessoas para as menções da proposta. Se não carregar, o campo funciona sem a lista.
  const [people, setPeople] = useState<MentionPerson[]>([])

  useEffect(() => {
    const ctrl = new AbortController()
    getPeople(ctrl.signal)
      .then(setPeople)
      .catch(() => {})
    return () => ctrl.abort()
  }, [])

  useEffect(() => {
    const ctrl = new AbortController()
    getAvailability(monthId, ctrl.signal)
      .then((f) => {
        setForm(f)
        setProposal(f.ruleProposal?.text ?? '')
        setRequestOpen(!!f.ruleProposal && !f.ruleProposal.locked)
        setRequestFocus(false)
        // Preenche com a resposta já gravada (se houver).
        setAvailableAll(f.response?.availableAll ?? null)
        setUnavailable(new Set(f.response?.unavailableEventIds ?? []))
        setAnswers(Object.fromEntries((f.response?.answers ?? []).map((a) => [a.questionId, a.value])))
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return setForm(null)
        if (!ctrl.signal.aborted) setLoadError(true)
      })
    return () => ctrl.abort()
  }, [monthId, reload])

  const rows = useMemo(() => (form ? availabilityRows(form.events) : []), [form])

  const isMarked = (row: AvailabilityRow) => row.eventIds.every((id) => unavailable.has(id))

  function toggleRow(row: AvailabilityRow) {
    const next = new Set(unavailable)
    if (isMarked(row)) row.eventIds.forEach((id) => next.delete(id))
    else row.eventIds.forEach((id) => next.add(id))
    setUnavailable(next)
    setErrors(({ unavailableEventIds: _drop, ...rest }) => rest)
  }

  function chooseAll(value: boolean) {
    setAvailableAll(value)
    // Mantém as marcações: se a pessoa voltar para "Não", elas continuam lá.
    setErrors(({ availableAll: _a, unavailableEventIds: _u, ...rest }) => rest)
  }

  function setAnswer(questionId: number, value: string) {
    setAnswers((prev) => ({ ...prev, [questionId]: value }))
    setErrors(({ [answerKey(questionId)]: _drop, ...rest }) => rest)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!form) return
    setSaveError(null)
    const local = validate(form, availableAll, unavailable, answers, proposal)
    if (Object.keys(local).length > 0) return setErrors(local)

    setSaving(true)
    try {
      await saveAvailability(form.monthId, {
        availableAll: availableAll === true,
        // Só os eventos que ainda são deste mês (e nenhum com "Sim").
        unavailableEventIds: availableAll ? [] : form.events.filter((ev) => unavailable.has(ev.id)).map((ev) => ev.id),
        answers: form.questions.map((q) => ({ questionId: q.id, value: answers[q.id] ?? '' })),
        // Depois da decisão do coordenador o campo some; não envia nada.
        ...(form.ruleProposal?.locked ? {} : { ruleProposal: proposal.trim() }),
      })
      const state: AvailabilitySavedState = { saved: monthTitle(form.year, form.month) }
      navigate('/disponibilidade', { state })
    } catch (err) {
      if (err instanceof ApiError && err.code === 'validation') {
        setErrors(err.fields ?? {})
      } else if (err instanceof ApiError && (err.code === 'voting_closed' || err.code === 'voting_not_started')) {
        // A votação mudou desde que a tela abriu: recarrega em modo visualização.
        setSaveError(err.code === 'voting_closed' ? 'A votação deste formulário já foi encerrada.' : 'A votação ainda não começou.')
        setReload((n) => n + 1)
      } else {
        setSaveError('Não foi possível enviar. Tente de novo.')
      }
    } finally {
      setSaving(false)
    }
  }

  const title = form ? monthTitle(form.year, form.month) : 'Formulário'

  return (
    <main className="sched">
      <PageHeader title={title} backTo="/disponibilidade" />

      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar o formulário. Tente de novo.
        </p>
      )}
      {form === undefined && !loadError && <p className="sched-muted">Carregando…</p>}
      {form === null && <p className="sched-muted">Formulário não encontrado.</p>}
      {saveError && (
        <p className="sched-error" role="alert">
          {saveError}
        </p>
      )}

      {form && form.status !== 'open' && <ReadOnlyView form={form} rows={rows} />}

      {form && form.status === 'open' && (
        <form className="sched-card" onSubmit={handleSubmit} noValidate aria-label={`Disponibilidade de ${title}`}>
          <p className="sched-muted">Responda até {dayMonth(form.votingEndsOn)}.</p>

          {/* Perguntas extras primeiro: o "Não" abre a lista de eventos logo abaixo
              da pergunta inicial, sem empurrar as perguntas para o fim da tela. */}
          {form.questions.map((q) => {
            const err = errors[answerKey(q.id)]
            const inputId = `${formId}-q-${q.id}`
            return (
              <div key={q.id} className="avail-group">
                {q.answerType === 'yes_no' ? (
                  <>
                    <span className="avail-question" id={inputId}>
                      {q.text}
                    </span>
                    <div className="sched-segmented" role="group" aria-labelledby={inputId} aria-invalid={!!err}>
                      {(['yes', 'no'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          aria-pressed={answers[q.id] === v}
                          onClick={() => setAnswer(q.id, v)}
                        >
                          {v === 'yes' ? 'Sim' : 'Não'}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <label className="sched-field" htmlFor={inputId}>
                    <span className="avail-question">{q.text}</span>
                    <textarea
                      id={inputId}
                      rows={2}
                      maxLength={255}
                      value={answers[q.id] ?? ''}
                      aria-invalid={!!err}
                      onChange={(e) => setAnswer(q.id, e.target.value)}
                    />
                  </label>
                )}
                {err && (
                  <p className="sched-field-error">{err === 'required' ? MESSAGES.answerRequired : MESSAGES.answerInvalid(q)}</p>
                )}
              </div>
            )
          })}

          <div className="avail-group">
            {/* Pergunta à esquerda e Sim/Não à direita, na mesma linha. */}
            <div className="avail-inline">
              <span className="avail-question" id={`${formId}-all`}>
                {ALL_QUESTION}
              </span>
              <div className="avail-choices" role="group" aria-labelledby={`${formId}-all`}>
                <button
                  type="button"
                  className="avail-choice"
                  aria-pressed={availableAll === true}
                  onClick={() => chooseAll(true)}
                >
                  Sim
                </button>
                <button
                  type="button"
                  className="avail-choice"
                  aria-pressed={availableAll === false}
                  onClick={() => chooseAll(false)}
                >
                  Não
                </button>
              </div>
            </div>
            {errors.availableAll && <p className="sched-field-error">{MESSAGES.availableAll}</p>}
          </div>

          {availableAll === false && (
            <fieldset className="avail-group" aria-describedby={`${formId}-events-hint`}>
              <legend className="avail-question">Em quais você não pode?</legend>
              <p id={`${formId}-events-hint`} className="sched-muted">
                Marque cada evento em que você não pode servir.
              </p>
              {rows.length === 0 ? (
                <p className="sched-muted">Este formulário ainda não tem eventos.</p>
              ) : (
                <ul className="sched-list">
                  {rows.map((row) => (
                    <li key={row.key}>
                      <label className={`avail-row${isMarked(row) ? ' avail-row-marked' : ''}`}>
                        <input type="checkbox" checked={isMarked(row)} onChange={() => toggleRow(row)} />
                        <span className="sched-item-text">
                          <span className="sched-item-name">{row.title}</span>
                          <span className="sched-item-hint">{row.hint}</span>
                        </span>
                        {row.kind === 'special' && <span className="sched-badge avail-badge-special">Especial</span>}
                        {isMarked(row) && <span className="avail-row-label">Não posso</span>}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {errors.unavailableEventIds && (
                <p className="sched-field-error" role="alert">
                  {errors.unavailableEventIds === 'invalid' ? MESSAGES.unavailableInvalid : MESSAGES.unavailableRequired}
                </p>
              )}
            </fieldset>
          )}

          <div className="avail-group avail-proposal">
            {form.ruleProposal?.locked ? (
              <>
                <span className="avail-question">{REQUEST_LABEL}</span>
                <p className="sched-muted">{REQUEST_SENT}</p>
              </>
            ) : !requestOpen ? (
              <button type="button" className="button-link avail-request-link" onClick={() => setRequestDialog(true)}>
                {REQUEST_LINK}
              </button>
            ) : (
              // key: recria o campo com o texto gravado quando o formulário recarrega.
              <MentionTextarea
                key={`${form.monthId}-${reload}`}
                label={REQUEST_LABEL}
                placeholder={REQUEST_PLACEHOLDER}
                people={people}
                initialText={form.ruleProposal?.text ?? ''}
                initialMentions={form.ruleProposal?.mentions}
                onChange={(stored) => {
                  setProposal(stored)
                  setErrors(({ ruleProposal: _drop, ...rest }) => rest)
                }}
                error={
                  errors.ruleProposal === 'mention_required'
                    ? REQUEST_MENTION_REQUIRED
                    : errors.ruleProposal
                      ? (RULE_TEXT_ERRORS[errors.ruleProposal as RuleTextError] ?? 'Revise o pedido.')
                      : null
                }
                rows={2}
                autoFocus={requestFocus}
                self={people.find((p) => p.id === userId)}
                showMentioned
              />
            )}
          </div>

          <ConfirmDialog
            open={requestDialog}
            title={REQUEST_DIALOG.title}
            message={REQUEST_DIALOG.message}
            cancelLabel={REQUEST_DIALOG.cancel}
            confirmLabel={REQUEST_DIALOG.confirm}
            emphasis="cancel"
            onCancel={() => setRequestDialog(false)}
            onConfirm={() => {
              setRequestDialog(false)
              setRequestFocus(true)
              setRequestOpen(true)
            }}
          />

          <div className="sched-actions">
            <button type="submit" className="button-primary" disabled={saving}>
              {saving ? 'Enviando…' : form.response ? 'Salvar alteração' : 'Enviar'}
            </button>
          </div>
        </form>
      )}
    </main>
  )
}

/** Fora do período de votação: só texto, sem campos e sem botão de enviar. */
function ReadOnlyView({ form, rows }: { form: AvailabilityForm; rows: AvailabilityRow[] }) {
  const r = form.response
  const closed = form.status === 'closed'
  const unavailable = new Set(r && !r.availableAll ? r.unavailableEventIds : [])
  const answers = new Map((r?.answers ?? []).map((a) => [a.questionId, a.value]))
  const showAnswers = closed && r !== null

  return (
    <article className="sched-card" aria-label={`Formulário de ${monthTitle(form.year, form.month)}`}>
      <p className="avail-notice" role="status">
        {closed ? `Votação encerrada em ${dayMonth(form.votingEndsOn)}.` : `A votação abre em ${dayMonth(form.votingStartsOn)}.`}
      </p>

      {form.questions.length > 0 && (
        <section className="sched-section">
          <h3>Perguntas extras</h3>
          <ul className="sched-list">
            {form.questions.map((q) => (
              <li key={q.id} className="sched-item">
                <span className="sched-item-text">
                  <span className="sched-item-name">{q.text}</span>
                  {showAnswers && <span className="sched-item-hint">{answerText(q, answers.get(q.id))}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {closed && (
        <section className="sched-section">
          <h3>Sua resposta</h3>
          {r === null ? (
            <p className="sched-muted">Você não respondeu este formulário.</p>
          ) : (
            <p>{r.availableAll ? 'Pode servir em todos os eventos.' : 'Não pode em alguns eventos (marcados abaixo).'}</p>
          )}
        </section>
      )}

      {form.ruleProposal && (
        <section className="sched-section">
          <h3>Seu pedido</h3>
          {form.ruleProposal.locked || form.ruleProposal.text === null ? (
            <p className="sched-muted">{REQUEST_SENT}</p>
          ) : (
            <RuleText text={form.ruleProposal.text} mentions={form.ruleProposal.mentions} />
          )}
        </section>
      )}

      <section className="sched-section">
        <h3>Eventos</h3>
        {rows.length === 0 ? (
          <p className="sched-muted">Nenhum evento.</p>
        ) : (
          <ul className="sched-list">
            {rows.map((row) => {
              const marked = row.eventIds.some((id) => unavailable.has(id))
              return (
                <li key={row.key} className="sched-item">
                  <span className="sched-item-text">
                    <span className="sched-item-name">{row.title}</span>
                    <span className="sched-item-hint">{row.hint}</span>
                  </span>
                  {row.kind === 'special' && <span className="sched-badge avail-badge-special">Especial</span>}
                  {marked && <span className="sched-badge avail-badge-cannot">Não posso</span>}
                </li>
              )
            })}
          </ul>
        )}
      </section>

    </article>
  )
}

export default AvailabilityFormPage

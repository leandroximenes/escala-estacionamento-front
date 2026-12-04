import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError, createRule, updateRule, type Rule, type RuleTextError, type User } from '../api/client'
import Avatar from './Avatar'
import {
  mentionQuery,
  normalize,
  ruleLength,
  toEditable,
  toStored,
  type MentionChoice,
} from './ruleMentions'

const MAX_LENGTH = 1000
const MAX_SUGGESTIONS = 6

const TEXT_ERRORS: Record<RuleTextError, string> = {
  required: 'Escreva a regra.',
  too_long: 'A regra passou de 1.000 caracteres.',
  unknown_user: 'Uma das pessoas citadas não existe mais. Apague a menção e escolha de novo na lista.',
}

type Props = {
  /** Regra em edição; sem valor, cria uma nova. */
  rule?: Rule
  /** Usuários ativos (inclusive pré-cadastrados), para as menções. */
  people: User[]
  onSaved: (rule: Rule) => void
}

const displayName = (u: User) => u.screenName ?? u.name ?? ''

/**
 * Formulário da regra, para ir dentro do BottomSheet: texto com menções `@`,
 * contador e "Apenas para a próxima escala". Um textarea comum: ao digitar `@`,
 * a lista de pessoas aparece logo abaixo, filtrada pelo que vem depois do `@`.
 */
function RuleEditor({ rule, people, onSaved }: Props) {
  const textId = useId()
  const counterId = useId()
  const errorId = useId()
  const textarea = useRef<HTMLTextAreaElement>(null)

  // Estado inicial calculado uma vez: o componente é montado a cada abertura.
  const [initial] = useState(() => (rule ? toEditable(rule.text, rule.mentions) : { text: '', choices: [] }))
  const [text, setText] = useState(initial.text)
  const [choices, setChoices] = useState<MentionChoice[]>(initial.choices)
  const [nextOnly, setNextOnly] = useState(rule?.nextScheduleOnly ?? false)
  const [caret, setCaret] = useState(initial.text.length)
  // Onde pôr o cursor depois de inserir uma menção (aplicado após o render).
  const pendingCaret = useRef<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const stored = toStored(text, choices)
  const length = ruleLength(stored) // conta como o backend: "@[12]", e não "@Beto Parreira"

  // Ao abrir, o foco vai para o texto, com o cursor no fim. Fica para o próximo
  // quadro porque o showModal do BottomSheet roda depois e foca o "×".
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const el = textarea.current
      el?.focus()
      el?.setSelectionRange(el.value.length, el.value.length)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  // Depois de inserir uma menção, devolve o cursor para logo depois dela. É
  // depois do render porque o textarea só recebe o texto novo nele.
  useLayoutEffect(() => {
    const pos = pendingCaret.current
    if (pos === null) return
    pendingCaret.current = null
    textarea.current?.focus()
    textarea.current?.setSelectionRange(pos, pos)
  }, [text])

  const query = mentionQuery(text, caret)
  // Menção já escolhida seguida de mais texto ("@Renan e"): não é mais busca.
  const finished = query && choices.some((c) => query.query.startsWith(c.name) && query.query.length > c.name.length)
  const suggestions =
    query && !finished
      ? people.filter((p) => normalize(displayName(p)).includes(normalize(query.query))).slice(0, MAX_SUGGESTIONS)
      : []

  const choose = (person: User) => {
    if (!query) return
    const name = displayName(person)
    const insert = `@${name} `
    const next = text.slice(0, query.start) + insert + text.slice(caret)
    setText(next)
    setChoices([...choices, { id: person.id, name }])
    setCaret(query.start + insert.length)
    pendingCaret.current = query.start + insert.length
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (length === 0) return setError(TEXT_ERRORS.required)
    if (length > MAX_LENGTH) return setError(TEXT_ERRORS.too_long)
    setError(null)
    setSaving(true)
    try {
      const input = { text: stored, nextScheduleOnly: nextOnly }
      onSaved(rule ? await updateRule(rule.id, input) : await createRule(input))
    } catch (err) {
      const code = err instanceof ApiError ? (err.fields?.text as RuleTextError | undefined) : undefined
      setError(code && TEXT_ERRORS[code] ? TEXT_ERRORS[code] : 'Não foi possível salvar. Tente de novo.')
      setSaving(false)
    }
  }

  const syncCaret = () => setCaret(textarea.current?.selectionStart ?? text.length)

  return (
    <form className="rule-editor" onSubmit={submit} noValidate>
      <div className="sched-field">
        <label htmlFor={textId}>Regra</label>
        <textarea
          ref={textarea}
          id={textId}
          rows={5}
          value={text}
          placeholder="Ex.: @Fulano sempre no mesmo time do @Beltrano"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${counterId} ${error ? errorId : ''}`}
          onChange={(e) => {
            setText(e.target.value)
            setCaret(e.target.selectionStart)
          }}
          onSelect={syncCaret}
          onClick={syncCaret}
        />
        <div className="rule-editor-help">
          <span className="sched-muted">Digite @ para citar uma pessoa.</span>
          <span id={counterId} className={length > MAX_LENGTH ? 'rule-counter rule-counter-over' : 'rule-counter'}>
            {length}/{MAX_LENGTH}
          </span>
        </div>
      </div>

      {suggestions.length > 0 && (
        <ul className="rule-suggestions" aria-label="Pessoas">
          {suggestions.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="rule-suggestion"
                // Impede o textarea de perder o foco (e o teclado do celular de fechar).
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(p)}
              >
                <Avatar user={p} size={32} />
                <span>{displayName(p)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p id={errorId} className="sched-field-error" role="alert">
          {error}
        </p>
      )}

      <label className="rule-check">
        <input type="checkbox" checked={nextOnly} onChange={(e) => setNextOnly(e.target.checked)} />
        <span>
          Apenas para a próxima escala
          <span className="rule-check-hint">Sem marcar, a regra vale para todas as escalas.</span>
        </span>
      </label>

      <button type="submit" className="button-primary" disabled={saving}>
        {saving ? 'Salvando…' : 'Salvar'}
      </button>
    </form>
  )
}

export default RuleEditor

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { ApiError, createRule, updateRule, type Rule, type RuleTextError, type User } from '../api/client'
import Avatar from './Avatar'
import {
  matchPeople,
  mentionQuery,
  ruleLength,
  toEditable,
  toStored,
  type MentionChoice,
} from './ruleMentions'

const MAX_LENGTH = 1000
// Altura máxima da lista: cerca de 4 pessoas; o resto fica na rolagem.
const POPUP_MAX_HEIGHT = 196
// Abaixo disso não cabem 2 pessoas acima do texto: a lista abre embaixo.
const MIN_POPUP_HEIGHT = 120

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
 * Formulário da regra (tela RuleFormPage): texto com menções `@`,
 * contador e "Apenas para a próxima escala". Um textarea comum: ao digitar `@`,
 * a lista de pessoas abre como popup logo acima do texto, filtrada pelo que vem
 * depois do `@`. Só abre digitando: pôr o cursor numa menção não abre.
 */
function RuleEditor({ rule, people, onSaved }: Props) {
  const textId = useId()
  const counterId = useId()
  const errorId = useId()
  const textarea = useRef<HTMLTextAreaElement>(null)

  // Estado inicial calculado uma vez: a tela só monta o editor com a regra já carregada.
  const [initial] = useState(() => (rule ? toEditable(rule.text, rule.mentions) : { text: '', choices: [] }))
  const [text, setText] = useState(initial.text)
  const [choices, setChoices] = useState<MentionChoice[]>(initial.choices)
  const [nextOnly, setNextOnly] = useState(rule?.nextScheduleOnly ?? false)
  const [caret, setCaret] = useState(initial.text.length)
  // Onde pôr o cursor depois de inserir uma menção (aplicado após o render).
  const pendingCaret = useRef<number | null>(null)
  // A lista só abre enquanto a pessoa digita; mover o cursor fecha.
  const [typing, setTyping] = useState(false)
  // Posição do cursor deixada pela última digitação, para saber se ele mudou depois.
  const typedCaret = useRef<number | null>(null)
  const [popupStyle, setPopupStyle] = useState<CSSProperties>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const stored = toStored(text, choices)
  // Pessoas que de fato viraram menção (@[id]) no texto, na ordem e sem repetir:
  // confirma ao admin quem ficou marcado.
  const mentioned = [...new Set([...stored.matchAll(/@\[(\d+)\]/g)].map((m) => Number(m[1])))].map(
    (id) => choices.find((c) => c.id === id)!,
  )
  const length = ruleLength(stored) // conta como o backend: "@[12]", e não "@Beto Parreira"

  // Ao abrir, o foco vai para o texto, com o cursor no fim (no próximo quadro,
  // depois de a tela terminar de montar).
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
  const suggestions = typing && query && !finished ? matchPeople(people, displayName, query.query) : []
  const popupOpen = suggestions.length > 0

  // O popup fica fixo na tela, logo acima do textarea. Sem espaço acima (texto
  // perto do topo), abre logo abaixo. Recalcula quando a tela muda (teclado do celular).
  useLayoutEffect(() => {
    if (!popupOpen) return
    const place = () => {
      const r = textarea.current?.getBoundingClientRect()
      if (!r) return
      const viewHeight = window.visualViewport?.height ?? window.innerHeight
      const above = r.top - 12
      const below = viewHeight - r.bottom - 12
      setPopupStyle(
        above >= MIN_POPUP_HEIGHT || above >= below
          ? { left: r.left, width: r.width, bottom: window.innerHeight - r.top + 6, maxHeight: Math.min(POPUP_MAX_HEIGHT, above) }
          : { left: r.left, width: r.width, top: r.bottom + 6, maxHeight: Math.min(POPUP_MAX_HEIGHT, below) },
      )
    }
    place()
    window.addEventListener('resize', place)
    window.visualViewport?.addEventListener('resize', place)
    return () => {
      window.removeEventListener('resize', place)
      window.visualViewport?.removeEventListener('resize', place)
    }
  }, [popupOpen])

  const choose = (person: User) => {
    if (!query) return
    const name = displayName(person)
    const insert = `@${name} `
    const next = text.slice(0, query.start) + insert + text.slice(caret)
    setText(next)
    setChoices([...choices, { id: person.id, name }])
    setCaret(query.start + insert.length)
    setTyping(false)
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

  // Cursor movido sem digitar (toque, seta, seleção): atualiza e fecha a lista.
  const syncCaret = () => {
    const pos = textarea.current?.selectionStart ?? text.length
    setCaret(pos)
    if (pos !== typedCaret.current) setTyping(false)
  }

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
          className={popupOpen ? 'rule-textarea-lifted' : undefined}
          onChange={(e) => {
            setText(e.target.value)
            setCaret(e.target.selectionStart)
            typedCaret.current = e.target.selectionStart
            setTyping(true)
          }}
          onSelect={syncCaret}
          onClick={syncCaret}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && popupOpen) {
              e.preventDefault() // não fecha o painel inteiro
              setTyping(false)
            }
          }}
        />
        <div className="rule-editor-help">
          <span className="sched-muted">Digite @ para citar uma pessoa.</span>
          <span id={counterId} className={length > MAX_LENGTH ? 'rule-counter rule-counter-over' : 'rule-counter'}>
            {length}/{MAX_LENGTH}
          </span>
        </div>
      </div>

      {popupOpen && (
        <>
          {/* Fundo escurecido: tocar fora fecha a lista sem tirar o foco do texto. */}
          <div
            className="rule-suggestions-scrim"
            onPointerDown={(e) => {
              e.preventDefault()
              setTyping(false)
            }}
          />
          <div className="rule-suggestions" style={popupStyle}>
            <p className="rule-suggestions-count">
              {suggestions.length === 1 ? '1 pessoa' : `${suggestions.length} pessoas · continue digitando`}
            </p>
            <ul aria-label="Pessoas">
              {suggestions.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className="rule-suggestion"
                    // Impede o textarea de perder o foco (e o teclado do celular de fechar).
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => choose(p)}
                  >
                    <Avatar user={p} size={28} />
                    <span>{displayName(p)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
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

      {mentioned.length > 0 && (
        <div className="rule-mentioned">
          <span className="rule-mentioned-label">Pessoas citadas</span>
          <ul>
            {mentioned.map((c) => (
              <li key={c.id}>{c.name}</li>
            ))}
          </ul>
        </div>
      )}

      <button type="submit" className="button-primary" disabled={saving}>
        {saving ? 'Salvando…' : 'Salvar'}
      </button>
    </form>
  )
}

export default RuleEditor

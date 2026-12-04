import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { MentionPerson, Person } from '../api/client'
import Avatar from './Avatar'
import {
  RULE_MAX_LENGTH,
  matchPeople,
  mentionQuery,
  ruleLength,
  toEditable,
  toStored,
  type MentionChoice,
} from './ruleMentions'
import './MentionTextarea.css'
// Altura máxima da lista: cerca de 4 pessoas; o resto fica na rolagem.
const POPUP_MAX_HEIGHT = 196
// Abaixo disso não cabem 2 pessoas acima do texto: a lista abre embaixo.
const MIN_POPUP_HEIGHT = 120

type Props = {
  label: string
  placeholder?: string
  /** Pessoas ativas que podem ser citadas. */
  people: MentionPerson[]
  /** Texto gravado (com `@[id]`) e as pessoas citadas nele, para começar. */
  initialText?: string
  initialMentions?: Person[]
  /** Recebe o texto no formato gravado (`@[id]`) a cada mudança. */
  onChange: (stored: string) => void
  error?: string | null
  /** Foca o campo ao abrir (no formulário de regra; não no meio de um formulário longo). */
  autoFocus?: boolean
  rows?: number
  /** Mostra a lista "Pessoas citadas" abaixo do campo. */
  showMentioned?: boolean
  /** Quem está usando o campo: mostra "Citar a mim" enquanto não estiver citado. */
  self?: MentionPerson
}

/**
 * Campo de texto com menções `@` (regras e propostas de regra). Um textarea
 * comum: ao digitar `@`, a lista de pessoas abre como popup logo acima do
 * texto, filtrada pelo que vem depois do `@`. Só abre digitando: pôr o cursor
 * numa menção não abre. O texto mostrado tem `@Nome`; o que sai em onChange
 * tem `@[id]`, como o backend guarda.
 */
function MentionTextarea({
  label,
  placeholder,
  people,
  initialText = '',
  initialMentions = [],
  onChange,
  error,
  autoFocus = false,
  rows = 5,
  showMentioned = false,
  self,
}: Props) {
  const textId = useId()
  const counterId = useId()
  const errorId = useId()
  const textarea = useRef<HTMLTextAreaElement>(null)

  // Estado inicial calculado uma vez: quem usa só monta o campo com o texto já carregado.
  const [initial] = useState(() => toEditable(initialText, initialMentions))
  const [text, setText] = useState(initial.text)
  const [choices, setChoices] = useState<MentionChoice[]>(initial.choices)
  const [caret, setCaret] = useState(initial.text.length)
  // Onde pôr o cursor depois de inserir uma menção (aplicado após o render).
  const pendingCaret = useRef<number | null>(null)
  // A lista só abre enquanto a pessoa digita; mover o cursor fecha.
  const [typing, setTyping] = useState(false)
  // Posição do cursor deixada pela última digitação, para saber se ele mudou depois.
  const typedCaret = useRef<number | null>(null)
  const [popupStyle, setPopupStyle] = useState<CSSProperties>({})

  const stored = toStored(text, choices)
  // Pessoas que de fato viraram menção (@[id]) no texto, na ordem e sem repetir.
  const mentioned = [...new Set([...stored.matchAll(/@\[(\d+)\]/g)].map((m) => Number(m[1])))].map(
    (id) => choices.find((c) => c.id === id)!,
  )
  const length = ruleLength(stored) // conta como o backend: "@[12]", e não "@Beto Parreira"

  // Troca o texto (e as escolhas) e avisa quem usa, já no formato gravado.
  const update = (nextText: string, nextChoices: MentionChoice[]) => {
    setText(nextText)
    setChoices(nextChoices)
    onChange(toStored(nextText, nextChoices))
  }

  // Foco no texto, com o cursor no fim (no próximo quadro, depois de a tela montar).
  useEffect(() => {
    if (!autoFocus) return
    const frame = requestAnimationFrame(() => {
      const el = textarea.current
      el?.focus()
      el?.setSelectionRange(el.value.length, el.value.length)
    })
    return () => cancelAnimationFrame(frame)
  }, [autoFocus])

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
  const suggestions = typing && query && !finished ? matchPeople(people, (p) => p.name, query.query) : []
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

  const choose = (person: MentionPerson) => {
    if (!query) return
    const insert = `@${person.name} `
    const next = text.slice(0, query.start) + insert + text.slice(caret)
    update(next, [...choices, { id: person.id, name: person.name }])
    setCaret(query.start + insert.length)
    setTyping(false)
    pendingCaret.current = query.start + insert.length
  }

  // "Citar a mim": insere a menção ao próprio usuário no cursor, com espaço
  // antes se estiver colada numa palavra.
  const citeSelf = () => {
    if (!self) return
    const pos = Math.min(caret, text.length)
    const before = text.slice(0, pos)
    const insert = `${before && !/\s$/.test(before) ? ' ' : ''}@${self.name} `
    update(before + insert + text.slice(pos), [...choices, { id: self.id, name: self.name }])
    setCaret(pos + insert.length)
    setTyping(false)
    pendingCaret.current = pos + insert.length
  }
  const selfCited = !!self && mentioned.some((c) => c.id === self.id)

  // Cursor movido sem digitar (toque, seta, seleção): atualiza e fecha a lista.
  const syncCaret = () => {
    const pos = textarea.current?.selectionStart ?? text.length
    setCaret(pos)
    if (pos !== typedCaret.current) setTyping(false)
  }

  return (
    <>
      <div className="sched-field">
        <label htmlFor={textId}>{label}</label>
        <textarea
          ref={textarea}
          id={textId}
          rows={rows}
          value={text}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${counterId} ${error ? errorId : ''}`}
          className={popupOpen ? 'rule-textarea-lifted' : undefined}
          onChange={(e) => {
            update(e.target.value, choices)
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
          <span className="sched-muted">
            Digite @ para citar uma pessoa.
            {self && !selfCited && (
              <>
                {' '}
                <button
                  type="button"
                  className="rule-cite-self"
                  // Não tira o foco do texto (nem fecha o teclado do celular).
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={citeSelf}
                >
                  Citar a mim
                </button>
              </>
            )}
          </span>
          <span id={counterId} className={length > RULE_MAX_LENGTH ? 'rule-counter rule-counter-over' : 'rule-counter'}>
            {length}/{RULE_MAX_LENGTH}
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
                    <span>{p.name}</span>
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

      {showMentioned && mentioned.length > 0 && (
        <div className="rule-mentioned">
          <span className="rule-mentioned-label">Pessoas citadas</span>
          <ul>
            {mentioned.map((c) => (
              <li key={c.id}>{c.name}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

export default MentionTextarea

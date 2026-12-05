import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  ApiError,
  getScheduleChat,
  newScheduleConversation,
  sendScheduleMessage,
  type ChatMessage,
  type ChatStreamError,
  type ScheduleChat,
  type ScheduleDraft,
} from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'
import PageHeader from '../components/PageHeader'
import { monthTitle, weekdayDayMonth } from '../components/scheduleFormat'
import './MonthsPage.css'
import './ScheduleChatPage.css'

const MAX_TEXT = 2000

const STREAM_ERRORS: Record<ChatStreamError, string> = {
  ai_failed: 'A IA não respondeu. Tente de novo.',
  refusal: 'A IA não pôde responder a esse pedido.',
  limit_reached: 'A IA parou antes de terminar (limite de passos por mensagem). Peça para ela continuar.',
}

const usd = (v: number) => `US$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** "2 eventos · 9 pessoas" (pessoas diferentes em todo o rascunho). */
function draftSummary(draft: ScheduleDraft): string {
  const people = new Set(draft.events.flatMap((e) => e.people.map((p) => p.id)))
  return `${plural(draft.events.length, 'evento', 'eventos')} · ${plural(people.size, 'pessoa', 'pessoas')}`
}

/** /escala/:monthId: chat com a IA para montar o rascunho da escala do formulário. */
function ScheduleChatPage() {
  const { monthId } = useParams()
  const id = Number(monthId)
  const navigate = useNavigate()

  const [chat, setChat] = useState<ScheduleChat | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [cost, setCost] = useState(0)
  const [draftOpen, setDraftOpen] = useState(false)

  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState('')
  const [streaming, setStreaming] = useState('')
  const [error, setError] = useState('')
  const [confirmNew, setConfirmNew] = useState(false)

  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    getScheduleChat(id, ctrl.signal)
      .then((c) => {
        setChat(c)
        setMessages(c.conversation?.messages ?? [])
        setCost(c.conversation?.costUsd ?? 0)
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return
        if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
        else setLoadError(true)
      })
    return () => ctrl.abort()
  }, [id, navigate])

  // Mantém a última mensagem à vista enquanto a resposta chega.
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' })
  }, [messages, streaming, status, error])

  const setDraft = (draft: ScheduleDraft) => setChat((c) => (c ? { ...c, draft } : c))

  async function send(e: FormEvent) {
    e.preventDefault()
    const msg = text.trim()
    if (!msg || sending) return

    setSending(true)
    setError('')
    setStatus('Pensando…')
    setStreaming('')
    setText('')
    setMessages((list) => [...list, { id: -Date.now(), role: 'user', text: msg, createdAt: new Date().toISOString() }])

    try {
      await sendScheduleMessage(id, msg, {
        onStatus: setStatus,
        onText: (delta) => {
          setStatus('')
          setStreaming((s) => s + delta)
        },
        onDraft: setDraft,
        onDone: (message, total) => {
          setMessages((list) => [...list, message])
          setCost(total)
        },
        onError: (code) => setError(STREAM_ERRORS[code] ?? STREAM_ERRORS.ai_failed),
      })
    } catch (err) {
      if (err instanceof ApiError && err.code === 'busy') {
        setError('A IA ainda está respondendo outra mensagem deste formulário. Espere e tente de novo.')
      } else if (err instanceof ApiError && err.code === 'ai_not_configured') {
        setChat((c) => (c ? { ...c, aiConfigured: false } : c))
      } else {
        setError(STREAM_ERRORS.ai_failed)
      }
    } finally {
      setSending(false)
      setStatus('')
      setStreaming('')
    }
  }

  async function startNewConversation() {
    setConfirmNew(false)
    try {
      const conv = await newScheduleConversation(id)
      setMessages(conv.messages)
      setCost(conv.costUsd)
      setError('')
    } catch {
      setError('Não foi possível começar uma conversa nova. Tente de novo.')
    }
  }

  const title = chat ? monthTitle(chat.month.year, chat.month.month) : 'Gerar escala'

  return (
    <main className="sched chat">
      <div className="chat-top">
        <PageHeader title={title} backTo="/escala" />
        {chat && messages.length > 0 && (
          <button type="button" className="button-link chat-new" onClick={() => setConfirmNew(true)} disabled={sending}>
            Nova conversa
          </button>
        )}
      </div>

      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar a escala. Tente de novo.
        </p>
      )}
      {!chat && !loadError && <p className="sched-muted">Carregando…</p>}

      {chat && (
        <>
          <section className="sched-card chat-draft">
            <button
              type="button"
              className="chat-draft-toggle"
              aria-expanded={draftOpen}
              onClick={() => setDraftOpen((o) => !o)}
            >
              <span className="chat-draft-title">Rascunho da escala</span>
              <span className="sched-item-hint">{draftSummary(chat.draft)}</span>
              <span className="chat-draft-chevron" aria-hidden="true">
                {draftOpen ? '▴' : '▾'}
              </span>
            </button>
            {draftOpen && (
              <ul className="chat-draft-events">
                {chat.draft.events.map((ev) => (
                  <li key={ev.id}>
                    <p className="chat-draft-event">
                      <strong>{ev.name}</strong>
                      <span className="sched-item-hint">
                        {weekdayDayMonth(ev.arrivesAt.slice(0, 10))}, {ev.arrivesAt.slice(11, 16)}
                      </span>
                    </p>
                    {ev.people.length === 0 ? (
                      <p className="sched-muted chat-draft-empty">Ninguém escalado</p>
                    ) : (
                      <p className="chat-draft-people">
                        {ev.people.map((p, i) => (
                          <span key={p.id}>
                            {i > 0 && ', '}
                            {p.name}
                            {p.id === ev.coordinatorId && <span className="chat-coord"> (coordena)</span>}
                          </span>
                        ))}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="chat-messages" aria-live="polite">
            {messages.length === 0 && !sending && (
              <p className="sched-muted">
                Peça para a IA montar a escala, faça perguntas ("algum time ficou com menos de 4?") ou peça trocas.
              </p>
            )}
            {messages.map((m) => (
              <p key={m.id} className={`chat-bubble chat-${m.role}`}>
                {m.text}
              </p>
            ))}
            {streaming && <p className="chat-bubble chat-assistant">{streaming}</p>}
            {status && <p className="chat-status">{status}</p>}
            {error && (
              <p className="sched-error" role="alert">
                {error}
              </p>
            )}
            {cost > 0 && <p className="chat-cost">Esta conversa: {usd(cost)}</p>}
            <div ref={bottom} />
          </section>

          <footer className="chat-composer">
            {chat.aiConfigured ? (
              <form onSubmit={send}>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Escreva para a IA…"
                  rows={2}
                  maxLength={MAX_TEXT}
                  disabled={sending}
                  aria-label="Mensagem para a IA"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(e)
                  }}
                />
                <button type="submit" className="button-primary" disabled={sending || !text.trim()}>
                  Enviar
                </button>
              </form>
            ) : (
              <p className="sched-muted">A IA ainda não está configurada no servidor.</p>
            )}
          </footer>
        </>
      )}

      <ConfirmDialog
        open={confirmNew}
        title="Nova conversa"
        message="O chat fica vazio, mas o rascunho da escala continua como está."
        confirmLabel="Começar"
        onConfirm={startNewConversation}
        onCancel={() => setConfirmNew(false)}
      />
    </main>
  )
}

export default ScheduleChatPage

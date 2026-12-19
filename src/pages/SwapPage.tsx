import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import {
  ApiError,
  createSwap,
  getMySchedule,
  getMySwaps,
  getSwapOptions,
  type Swap,
  type SwapEvent,
  type SwapOptions,
  type SwapPerson,
  type TeamEvent,
} from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import ConfirmDialog from '../components/ConfirmDialog'
import PageHeader from '../components/PageHeader'
import { brasiliaNow, eventWhen, weekdayDayMonth } from '../components/scheduleFormat'
import SentSwap from '../components/SentSwap'
import { swapProposal, swapRequested, whatsappLink } from '../components/whatsapp'
import WhatsAppLink from '../components/WhatsAppLink'
import './AdminPage.css'
import './MonthsPage.css'
import './SwapPage.css'

const hours = (e: SwapEvent) => `${e.arrivesAt.slice(11, 16)} às ${e.leavesAt.slice(11, 16)}`
const day = (e: SwapEvent) => weekdayDayMonth(e.arrivesAt.slice(0, 10))

/** /trocar: escolher um dia meu e, com ?evento=<id>, com quem trocar. */
function SwapPage() {
  const { state } = useAuth()
  const [params] = useSearchParams()
  const eventId = Number(params.get('evento'))
  const [events, setEvents] = useState<TeamEvent[] | null>(null)
  const [sent, setSent] = useState<Swap[]>([])
  const [loadError, setLoadError] = useState(false)

  const load = useCallback((signal?: AbortSignal) => {
    return Promise.all([getMySchedule(signal), getMySwaps(signal)])
      .then(([mine, swaps]) => {
        const now = brasiliaNow()
        setEvents(mine.filter((e) => e.arrivesAt > now))
        setSent(swaps.sent)
        setLoadError(false)
      })
      .catch(() => {
        if (!signal?.aborted) setLoadError(true)
      })
  }, [])

  useEffect(() => {
    const ctrl = new AbortController()
    void load(ctrl.signal)
    return () => ctrl.abort()
  }, [load])

  // Sem sessão (ou se ela expirar aqui), volta para a home, que tem o login.
  if (state.status !== 'authenticated') return <Navigate to="/" replace />

  const openSwap = (id: number) => sent.find((s) => s.status === 'open' && s.fromEvent.id === id)
  const selected = events?.find((e) => e.id === eventId)
  if (selected && !openSwap(selected.id)) {
    return <ChoosePerson key={selected.id} event={selected} />
  }

  return (
    <main className="sched">
      <PageHeader title="Trocar escala" backTo="/" />
      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar seus dias. Tente de novo.
        </p>
      )}
      {!events && !loadError && <p className="sched-muted">Carregando…</p>}
      {events?.length === 0 && <p className="sched-muted">Você não tem dias futuros na escala.</p>}
      {events && events.length > 0 && (
        <>
          <h2 className="sched-title">Que dia você quer trocar?</h2>
          <ul className="sched-list">
            {events.map((e) => {
              const swap = openSwap(e.id)
              return (
                <li key={e.id}>
                  {swap ? (
                    <SentSwap swap={swap} onChange={load} />
                  ) : (
                    <Link to={`/trocar?evento=${e.id}`} className="sched-item">
                      <span className="sched-item-text">
                        <span className="sched-item-name">{day(e)}</span>
                        <span className="sched-item-hint">
                          {e.name} · {hours(e)}
                        </span>
                      </span>
                      <span className="sched-chevron" aria-hidden="true">
                        ›
                      </span>
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </main>
  )
}

/** A pessoa escolhida e, na troca, o evento dela (null = só vai no meu lugar). */
type Choice = { person: SwapPerson; to: SwapEvent | null }

const ERRORS: Record<string, string> = {
  target_unavailable: 'Essa pessoa não pode mais fazer essa troca. Escolha outra.',
  swap_open: 'Você já tem um pedido aberto para esse dia.',
  event_started: 'Esse evento já começou.',
  not_scheduled: 'Você não está mais na escala desse dia.',
}

function ChoosePerson({ event }: { event: TeamEvent }) {
  const [aware, setAware] = useState(false) // leu o aviso de conversar antes
  const [options, setOptions] = useState<SwapOptions | null>(null)
  const [choice, setChoice] = useState<Choice | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<Swap | null>(null)

  const load = useCallback(
    (signal?: AbortSignal) =>
      getSwapOptions(event.id, signal)
        .then(setOptions)
        .catch((err: unknown) => {
          if (signal?.aborted) return
          const known = err instanceof ApiError ? ERRORS[err.code] : undefined
          setError(known ?? 'Não foi possível carregar as pessoas. Tente de novo.')
        }),
    [event.id],
  )

  useEffect(() => {
    const ctrl = new AbortController()
    void load(ctrl.signal)
    return () => ctrl.abort()
  }, [load])

  async function submit() {
    if (!choice) return
    setConfirming(false)
    setBusy(true)
    setError(null)
    try {
      setCreated(await createSwap({ fromEventId: event.id, targetId: choice.person.id, toEventId: choice.to?.id ?? null }))
    } catch (err) {
      const known = err instanceof ApiError ? ERRORS[err.code] : undefined
      setError(known ?? 'Não foi possível solicitar. Tente de novo.')
      if (known) {
        setChoice(null)
        await load()
      }
    }
    setBusy(false)
  }

  if (created) return <Requested swap={created} />

  const row = (person: SwapPerson, to: SwapEvent | null) => (
    <li key={person.id} className="swap-person">
      <label className="swap-person-label">
        <input
          type="radio"
          name="swap-person"
          checked={choice?.person.id === person.id && choice.to?.id === to?.id}
          onChange={() => setChoice({ person, to })}
        />
        <Avatar user={person} size={40} />
        <span className="swap-person-name">{person.name}</span>
      </label>
      {person.whatsapp && (
        <WhatsAppLink
          number={person.whatsapp}
          text={swapProposal(person.name, event, to)}
          label={`Conversar com ${person.name} no WhatsApp`}
        />
      )}
    </li>
  )

  const myDay = (
    <div className="sched-card swap-mine">
      <span className="sched-item-hint">Seu dia</span>
      <strong>{day(event)}</strong>
      <span className="sched-item-hint">
        {event.name} · {hours(event)}
      </span>
    </div>
  )

  // Sozinho na tela, sem a lista: a pessoa lê antes de ver os nomes.
  if (!aware) {
    return (
      <main className="sched">
        <PageHeader title="Trocar escala" backTo="/trocar" />
        {myDay}
        <section className="swap-warning" aria-labelledby="swap-warning-title">
          <h2 id="swap-warning-title">Antes de trocar, combine 💬</h2>
          <p>
            Converse pelo WhatsApp com <strong>quantas pessoas quiser</strong>.
          </p>
          <p>
            Quando combinar com uma, <strong>marque o nome dela e solicite a troca</strong>.
          </p>
          <div className="sched-actions">
            <button type="button" className="button-primary swap-aware" onClick={() => setAware(true)}>
              Ciente, vou conversar no WhatsApp primeiro e depois trocar
            </button>
            <Link to="/trocar" className="button-secondary sched-link-button">
              Cancelar
            </Link>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="sched swap-page">
      <PageHeader title="Trocar escala" backTo="/trocar" />
      {myDay}

      {!options && !error && <p className="sched-muted">Carregando…</p>}
      {options && (
        <>
          <section className="sched-section">
            <h2 className="sched-title">Quem pode ir no seu lugar</h2>
            {options.cover.length === 0 ? (
              <p className="sched-muted">Ninguém disponível para esse dia.</p>
            ) : (
              <ul className="sched-list">{options.cover.map((p) => row(p, null))}</ul>
            )}
          </section>

          {options.events.length > 0 && (
            <section className="sched-section">
              <h2 className="sched-title">Trocar com outro dia</h2>
              {options.events.map((e) => (
                <details key={e.id} className="swap-day">
                  <summary>
                    <span className="sched-item-text">
                      <span className="sched-item-name">{day(e)}</span>
                      <span className="sched-item-hint">
                        {e.name} · {hours(e)}
                      </span>
                    </span>
                    <span className="sched-chevron" aria-hidden="true">
                      ›
                    </span>
                  </summary>
                  {e.people.length === 0 ? (
                    <p className="sched-muted">Ninguém desse time pode no seu dia.</p>
                  ) : (
                    <ul className="sched-list">{e.people.map((p) => row(p, e))}</ul>
                  )}
                </details>
              ))}
            </section>
          )}
        </>
      )}

      <div className="swap-submit">
        {error && (
          <p className="sched-error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="button-primary" disabled={!choice || busy} onClick={() => setConfirming(true)}>
          {choice ? `Solicitar troca a ${choice.person.name}` : 'Solicitar troca'}
        </button>
      </div>

      <ConfirmDialog
        open={confirming}
        title={`Já combinou com ${choice?.person.name ?? ''}?`}
        message={
          choice
            ? [
                choice.to
                  ? `${choice.person.name} vai em ${eventWhen(event)}, e você em ${eventWhen(choice.to)}.`
                  : `${choice.person.name} vai no seu lugar em ${eventWhen(event)}.`,
                'A escala só muda quando o pedido for aceito.',
              ]
            : ''
        }
        confirmLabel="Sim, solicitar"
        cancelLabel="Ainda não"
        onConfirm={() => void submit()}
        onCancel={() => setConfirming(false)}
      />
    </main>
  )
}

/** Pedido feito: falta avisar a pessoa, porque o app não envia notificação. */
function Requested({ swap }: { swap: Swap }) {
  const { target } = swap
  return (
    <main className="sched">
      <PageHeader title="Trocar escala" backTo="/" />
      <div className="sched-card" role="status">
        <h2>Pedido enviado ✓</h2>
        <p className="sched-muted">
          A escala muda quando {target.name} aceitar no app.
          {target.whatsapp && ' O app não manda aviso: mande uma mensagem.'}
        </p>
        {target.whatsapp && (
          <a
            className="button-primary sched-link-button"
            href={whatsappLink(target.whatsapp, swapRequested(swap, window.location.origin))}
            target="_blank"
            rel="noopener noreferrer"
          >
            Avisar {target.name} no WhatsApp
          </a>
        )}
        <Link to="/" className="button-secondary sched-link-button">
          Ir para o início
        </Link>
      </div>
    </main>
  )
}

export default SwapPage

import { useCallback, useEffect, useState } from 'react'
import { ApiError, actOnSwap, getMySwaps, type MySwaps as MySwapsData, type Swap } from '../api/client'
import ConfirmDialog from './ConfirmDialog'
import { eventWhen } from './scheduleFormat'
import SentSwap from './SentSwap'
import SwapCard from './SwapCard'
import Toast from './Toast'

/** Pedidos de troca na home: os recebidos, para responder, e os feitos. Sem pedidos, não mostra nada. */
function MySwaps({ onScheduleChange }: { onScheduleChange: () => void }) {
  const [data, setData] = useState<MySwapsData | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [accepting, setAccepting] = useState<Swap | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const closeNotice = useCallback(() => setNotice(null), [])

  const load = useCallback((signal?: AbortSignal) => {
    return getMySwaps(signal)
      .then((d) => {
        setData(d)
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

  async function answer(swap: Swap, action: 'accept' | 'refuse') {
    setAccepting(null)
    setBusy(true)
    try {
      await actOnSwap(swap.id, action)
      setNotice({ kind: 'ok', text: action === 'accept' ? 'Troca aceita. A escala já mudou.' : 'Pedido recusado.' })
      if (action === 'accept') onScheduleChange()
    } catch (err) {
      // 404 e 409: cancelado, já decidido ou sem sentido depois que a escala mudou.
      const gone = err instanceof ApiError && (err.status === 404 || err.status === 409)
      setNotice({ kind: 'error', text: gone ? 'Esse pedido não vale mais.' : 'Não foi possível responder. Tente de novo.' })
    }
    await load()
    setBusy(false)
  }

  const empty = !data || data.received.length + data.sent.length === 0

  return (
    <>
      {notice && <Toast kind={notice.kind} text={notice.text} onClose={closeNotice} autoCloseMs={5000} />}
      {loadError && (
        <p className="home-error" role="alert">
          Não foi possível carregar os pedidos de troca. Tente de novo.
        </p>
      )}
      {!empty && (
        <section className="swap-list" aria-label="Pedidos de troca">
          {data.received.map((s) => (
            <SwapCard key={s.id} swap={s} myId={s.target.id} title={`${s.requester.name} pediu uma troca`}>
              <div className="swap-actions">
                <button type="button" className="button-secondary" disabled={busy} onClick={() => void answer(s, 'refuse')}>
                  Recusar
                </button>
                <button type="button" className="button-primary" disabled={busy} onClick={() => setAccepting(s)}>
                  Aceitar
                </button>
              </div>
            </SwapCard>
          ))}
          {data.sent.map((s) => (
            <SentSwap key={s.id} swap={s} onChange={load} />
          ))}
        </section>
      )}
      <ConfirmDialog
        open={accepting !== null}
        title="Aceitar a troca?"
        message={accepting ? acceptMessage(accepting) : ''}
        confirmLabel="Aceitar"
        cancelLabel="Voltar"
        onConfirm={() => accepting && void answer(accepting, 'accept')}
        onCancel={() => setAccepting(null)}
      />
    </>
  )
}

const acceptMessage = ({ requester, fromEvent, toEvent }: Swap) =>
  toEvent
    ? `Você passa a servir em ${eventWhen(fromEvent)}, e ${requester.name} vai no seu lugar em ${eventWhen(toEvent)}.`
    : `Você passa a servir em ${eventWhen(fromEvent)}, no lugar de ${requester.name}.`

export default MySwaps

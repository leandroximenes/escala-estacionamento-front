import { useCallback, useEffect, useState } from 'react'
import { ApiError, decideSwapAsAdmin, getOpenSwaps, type Swap, type SwapPerson } from '../api/client'
import ConfirmDialog from './ConfirmDialog'
import PendingSection from './PendingSection'
import SwapCard from './SwapCard'
import Toast from './Toast'
import { swapRequesterMessage, swapTargetReminder } from './whatsapp'
import WhatsAppLink from './WhatsAppLink'

type Decision = { swap: Swap; action: 'accept' | 'refuse' }

/** "Trocas aguardando" nas Pendências: o admin cobra ou decide no lugar da pessoa. Sem pedidos, não aparece. */
function OpenSwaps({ myId }: { myId: number }) {
  const [swaps, setSwaps] = useState<Swap[]>([])
  const [loadError, setLoadError] = useState(false)
  const [deciding, setDeciding] = useState<Decision | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const closeNotice = useCallback(() => setNotice(null), [])

  const load = useCallback((signal?: AbortSignal) => {
    return getOpenSwaps(signal)
      .then((list) => {
        setSwaps(list)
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

  async function decide({ swap, action }: Decision) {
    setDeciding(null)
    setBusy(true)
    try {
      await decideSwapAsAdmin(swap.id, action)
      setNotice({ kind: 'ok', text: action === 'accept' ? 'Troca aceita. A escala já mudou.' : 'Pedido recusado.' })
    } catch (err) {
      const gone = err instanceof ApiError && (err.status === 404 || err.status === 409)
      setNotice({ kind: 'error', text: gone ? 'Esse pedido não vale mais.' : 'Não foi possível responder. Tente de novo.' })
    }
    await load()
    setBusy(false)
  }

  function contact(person: SwapPerson, text: string, isRequester: boolean) {
    const isMe = person.id === myId
    return (
      <div className="swap-contact">
        <span>
          {person.name}
          {isMe && <span className="swap-tag"> (você)</span>}
          {isRequester && <span className="swap-tag"> · solicitante</span>}
        </span>
        {!isMe && person.whatsapp && (
          <WhatsAppLink number={person.whatsapp} text={text} label={`Chamar ${person.name} no WhatsApp`} />
        )}
      </div>
    )
  }

  return (
    <>
      {notice && <Toast kind={notice.kind} text={notice.text} onClose={closeNotice} autoCloseMs={5000} />}
      {loadError && (
        <p className="admin-error" role="alert">
          Não foi possível carregar as trocas. Tente de novo.
        </p>
      )}
      {swaps.length > 0 && (
        <PendingSection
          title="Trocas aguardando"
          subtitle={swaps.length === 1 ? '1 pedido' : `${swaps.length} pedidos`}
          defaultOpen
        >
          <div className="swap-list">
            {swaps.map((s) => (
              <SwapCard key={s.id} swap={s} title={`${s.requester.name} e ${s.target.name}`}>
                <div>
                  {contact(s.requester, swapRequesterMessage(s), true)}
                  {contact(s.target, swapTargetReminder(s, window.location.origin), false)}
                </div>
                <div className="swap-actions">
                  <button
                    type="button"
                    className="button-secondary"
                    disabled={busy}
                    onClick={() => setDeciding({ swap: s, action: 'refuse' })}
                  >
                    Recusar
                  </button>
                  <button
                    type="button"
                    className="button-primary"
                    disabled={busy}
                    onClick={() => setDeciding({ swap: s, action: 'accept' })}
                  >
                    Aceitar
                  </button>
                </div>
              </SwapCard>
            ))}
          </div>
        </PendingSection>
      )}
      <ConfirmDialog
        open={deciding !== null}
        title={deciding?.action === 'refuse' ? 'Recusar a troca?' : 'Aceitar a troca?'}
        message={
          deciding
            ? `Você responde no lugar de ${deciding.swap.target.name}. ` +
              (deciding.action === 'accept' ? 'A escala muda na hora.' : 'A escala fica como está.')
            : ''
        }
        confirmLabel={deciding?.action === 'refuse' ? 'Recusar' : 'Aceitar'}
        cancelLabel="Voltar"
        onConfirm={() => deciding && void decide(deciding)}
        onCancel={() => setDeciding(null)}
      />
    </>
  )
}

export default OpenSwaps

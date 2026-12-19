import { useState } from 'react'
import { ApiError, actOnSwap, type Swap } from '../api/client'
import SwapCard from './SwapCard'
import { swapRequested } from './whatsapp'
import WhatsAppLink from './WhatsAppLink'
import '../pages/AdminPage.css'

const TITLES: Record<Swap['status'], (name: string) => string> = {
  open: (name) => `Aguardando ${name} aceitar`,
  accepted: (name) => `Troca com ${name} aceita ✓`,
  refused: (name) => `Pedido a ${name} recusado`,
  closed: (name) => `Pedido a ${name} encerrado`,
  cancelled: (name) => `Pedido a ${name} cancelado`,
}

/** Um pedido meu: aberto, com WhatsApp e "Cancelar"; decidido, com o resultado e "Entendi". */
function SentSwap({ swap, onChange }: { swap: Swap; onChange: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const { target } = swap

  async function act(action: 'cancel' | 'seen') {
    setBusy(true)
    setFailed(false)
    try {
      await actOnSwap(swap.id, action)
    } catch (err) {
      // 409: a pessoa respondeu antes do cancelamento. Recarregar mostra o resultado.
      if (!(err instanceof ApiError && err.status === 409)) setFailed(true)
    }
    await onChange()
    setBusy(false)
  }

  return (
    <SwapCard swap={swap} myId={swap.requester.id} title={TITLES[swap.status](target.name)}>
      {swap.status === 'closed' && <p className="swap-note">Outra mudança na escala tornou essa troca impossível.</p>}
      {failed && (
        <p className="swap-error" role="alert">
          Não deu certo. Tente de novo.
        </p>
      )}
      {swap.status === 'open' ? (
        <>
          {target.whatsapp && (
            <div className="swap-contact">
              <span>Avisar {target.name}</span>
              <WhatsAppLink
                number={target.whatsapp}
                text={swapRequested(swap, window.location.origin)}
                label={`Avisar ${target.name} no WhatsApp`}
              />
            </div>
          )}
          <button type="button" className="button-secondary" disabled={busy} onClick={() => void act('cancel')}>
            Cancelar pedido
          </button>
        </>
      ) : (
        <button type="button" className="button-primary" disabled={busy} onClick={() => void act('seen')}>
          Entendi
        </button>
      )}
    </SwapCard>
  )
}

export default SentSwap

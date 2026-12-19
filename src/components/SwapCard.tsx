import type { ReactNode } from 'react'
import type { Swap, SwapEvent } from '../api/client'
import { weekdayDayMonth } from './scheduleFormat'
import './SwapCard.css'

function Move({ who, event }: { who: string; event: SwapEvent }) {
  return (
    <li>
      <strong>{who}</strong>
      <span>
        {weekdayDayMonth(event.arrivesAt.slice(0, 10))} · {event.arrivesAt.slice(11, 16)} às {event.leavesAt.slice(11, 16)}
      </span>
      <span className="swap-event-name">{event.name}</span>
    </li>
  )
}

type Props = {
  swap: Swap
  title: string
  /** Quem está vendo: o nome vira "Você". */
  myId?: number
  children?: ReactNode
}

/** Um pedido de troca: para onde cada um vai (ou iria), e as ações de quem está vendo. */
function SwapCard({ swap, title, myId, children }: Props) {
  const name = (p: { id: number; name: string }) => (p.id === myId ? 'Você' : p.name)
  // Recusado ou encerrado: ninguém mudou de lugar.
  const off = swap.status === 'refused' || swap.status === 'closed' || swap.status === 'cancelled'
  const goes = off ? 'iria em' : 'vai em'
  return (
    <article className="swap-card">
      <h3 className="swap-title">{title}</h3>
      <ul className="swap-moves">
        <Move who={`${name(swap.target)} ${goes}`} event={swap.fromEvent} />
        {swap.toEvent && <Move who={`${name(swap.requester)} ${goes}`} event={swap.toEvent} />}
      </ul>
      {off && <p className="swap-note">A escala ficou como estava.</p>}
      {!off && !swap.toEvent && (
        <p className="swap-note">
          {swap.requester.id === myId ? 'Você sai desse dia.' : `No lugar de ${swap.requester.name}.`}
        </p>
      )}
      {children}
    </article>
  )
}

export default SwapCard

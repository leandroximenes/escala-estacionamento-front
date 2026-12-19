import { useEffect, useState } from 'react'
import { getMySchedule, type MyScheduleEvent } from '../api/client'
import { groupByDay, weekdayDayMonth } from './scheduleFormat'
import './MySchedule.css'

/** Classes da etiqueta de uma pessoa do time. */
function chipClass(isCoordinator: boolean, isMe: boolean) {
  return ['my-chip', isCoordinator && 'my-chip-coord', isMe && 'my-chip-me'].filter(Boolean).join(' ')
}

/**
 * Dias em que o usuário está escalado, com o time de cada evento. Não mostra
 * nada enquanto carrega nem quando não há dias: a home fica vazia.
 */
function MySchedule({ userId }: { userId: number }) {
  const [events, setEvents] = useState<MyScheduleEvent[]>([])
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    const ctrl = new AbortController()
    getMySchedule(ctrl.signal)
      .then(setEvents)
      .catch(() => {
        if (!ctrl.signal.aborted) setLoadError(true)
      })
    return () => ctrl.abort()
  }, [])

  if (loadError) {
    return (
      <p className="my-error" role="alert">
        Não foi possível carregar seus dias na escala. Tente de novo.
      </p>
    )
  }
  if (events.length === 0) return null

  return (
    <div className="my-schedule">
      {groupByDay(events).map(([day, dayEvents]) => (
        <section key={day} className="my-day">
          <h2 className="my-day-title">{weekdayDayMonth(day)}</h2>
          {dayEvents.map((ev) => (
            <article key={ev.id} className={ev.finished ? 'my-event my-event-finished' : 'my-event'}>
              <div className="my-event-header">
                <h3 className="my-event-name">{ev.name}</h3>
                {ev.finished && <span className="my-badge">Encerrado</span>}
              </div>
              <p className="my-event-time">
                {ev.arrivesAt.slice(11, 16)} às {ev.leavesAt.slice(11, 16)}
              </p>
              <ul className="my-chips" aria-label="Time">
                {/* O coordenador primeiro, depois os demais na ordem do time. */}
                {[...ev.people]
                  .sort((x, y) => Number(y.id === ev.coordinatorId) - Number(x.id === ev.coordinatorId))
                  .map((p) => (
                    <li key={p.id} className={chipClass(p.id === ev.coordinatorId, p.id === userId)}>
                      {p.name}
                      {p.id === ev.coordinatorId && (
                        <>
                          {' '}
                          <abbr title="Coordenador">(C)</abbr>
                        </>
                      )}
                    </li>
                  ))}
              </ul>
            </article>
          ))}
        </section>
      ))}
    </div>
  )
}

export default MySchedule

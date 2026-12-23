import { Link } from 'react-router'
import type { TeamEvent } from '../api/client'
import { eventWhen, groupByDay, weekdayDayMonth } from './scheduleFormat'
import TeamStats from './TeamStats'
import './TeamDays.css'

/** Classes da etiqueta de uma pessoa do time. */
function chipClass(isCoordinator: boolean, isMe: boolean) {
  return ['team-chip', isCoordinator && 'team-chip-coord', isMe && 'team-chip-me'].filter(Boolean).join(' ')
}

type Props = {
  events: TeamEvent[]
  /** Quem está logado, destacado no time. */
  userId: number
  /** Põe "Editar" em cada evento que não terminou (só para o admin); diz para onde ele leva. */
  editTo?: (eventId: number) => string
}

/** Eventos agrupados por dia, cada um com o mínimo, quantas pessoas tem e o time. */
function TeamDays({ events, userId, editTo }: Props) {
  return (
    <div className="team-days">
      {groupByDay(events).map(([day, dayEvents]) => (
        <section key={day} className="team-day">
          <h2 className="team-day-title">{weekdayDayMonth(day)}</h2>
          {dayEvents.map((ev) => (
            <article key={ev.id} className={ev.finished ? 'team-event team-event-finished' : 'team-event'}>
              <div className="team-event-header">
                <h3 className="team-event-name">{ev.name}</h3>
                {ev.finished && <span className="team-badge">Encerrado</span>}
                {editTo && !ev.finished && (
                  <Link
                    to={editTo(ev.id)}
                    className="button-secondary sched-link-button team-event-edit"
                    aria-label={`Editar o time de ${ev.name}, ${eventWhen(ev)}`}
                  >
                    Editar
                  </Link>
                )}
              </div>
              <p className="team-event-time">
                {ev.arrivesAt.slice(11, 16)} às {ev.leavesAt.slice(11, 16)}
              </p>
              <TeamStats min={ev.minVolunteers} current={ev.people.length} finished={ev.finished} />
              {ev.people.length === 0 ? (
                <p className="team-empty">Ninguém escalado</p>
              ) : (
                <ul className="team-chips" aria-label="Time">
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
              )}
              {!ev.finished && ev.people.length > 0 && ev.coordinatorId === null && (
                <p className="team-no-coord">Sem coordenador</p>
              )}
            </article>
          ))}
        </section>
      ))}
    </div>
  )
}

export default TeamDays

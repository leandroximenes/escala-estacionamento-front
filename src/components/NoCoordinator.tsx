import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getTeamsWithoutCoordinator, type MonthEventRef } from '../api/client'
import PendingSection from './PendingSection'
import { weekdayDayMonth } from './scheduleFormat'

/** "Times sem coordenador" nas Pendências: tocar abre "Editar time". Sem nenhum, não aparece. */
function NoCoordinator() {
  const [events, setEvents] = useState<MonthEventRef[]>([])
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    const ctrl = new AbortController()
    getTeamsWithoutCoordinator(ctrl.signal)
      .then(setEvents)
      .catch(() => {
        if (!ctrl.signal.aborted) setLoadError(true)
      })
    return () => ctrl.abort()
  }, [])

  if (loadError) {
    return (
      <p className="admin-error" role="alert">
        Não foi possível carregar os times sem coordenador. Tente de novo.
      </p>
    )
  }
  if (events.length === 0) return null

  return (
    <PendingSection
      title="Times sem coordenador"
      subtitle={events.length === 1 ? '1 time' : `${events.length} times`}
      defaultOpen
    >
      <ul className="sched-list">
        {events.map((e) => (
          <li key={e.id}>
            <Link to={`/ajustar-escala/${e.id}?de=pendencias`} className="sched-item">
              <span className="sched-item-text">
                <span className="sched-item-name">{weekdayDayMonth(e.arrivesAt.slice(0, 10))}</span>
                <span className="sched-item-hint">
                  {e.name} · {e.arrivesAt.slice(11, 16)} às {e.leavesAt.slice(11, 16)}
                </span>
              </span>
              <span className="sched-chevron" aria-hidden="true">
                ›
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </PendingSection>
  )
}

export default NoCoordinator

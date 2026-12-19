import { useEffect, useState } from 'react'
import { getMySchedule, type TeamEvent } from '../api/client'
import TeamDays from './TeamDays'

/**
 * Dias em que o usuário está escalado, com o time de cada evento. Não mostra
 * nada enquanto carrega nem quando não há dias: a home fica vazia.
 */
function MySchedule({ userId }: { userId: number }) {
  const [events, setEvents] = useState<TeamEvent[]>([])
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
      <p className="home-error" role="alert">
        Não foi possível carregar seus dias na escala. Tente de novo.
      </p>
    )
  }
  if (events.length === 0) return null

  return <TeamDays events={events} userId={userId} />
}

export default MySchedule

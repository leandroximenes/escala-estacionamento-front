import { useEffect, useState } from 'react'
import { getMonthSchedule, type MonthSchedule } from '../api/client'
import { SERVED_PHRASES, UPCOMING_PHRASES } from './homePhrases'
import { weekdayDayMonth, yearMonthKey } from './scheduleFormat'
import TeamDays from './TeamDays'
import './HomeSchedule.css'

type Props = {
  userId: number
  /** Muda depois de uma troca, para buscar a escala de novo. */
  version: number
}

/**
 * A mensagem ao voluntário (vai servir ou já serviu) e as próximas escalas
 * até o fim do mês, com os times de todos. Não mostra nada enquanto carrega.
 */
function HomeSchedule({ userId, version }: Props) {
  const [schedule, setSchedule] = useState<MonthSchedule | null>(null)
  const [loadError, setLoadError] = useState(false)
  // Sorteado uma vez por abertura: a frase não troca a cada renderização.
  const [luck] = useState(Math.random)

  useEffect(() => {
    const ctrl = new AbortController()
    getMonthSchedule(ctrl.signal)
      .then((s) => {
        setSchedule(s)
        setLoadError(false)
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setLoadError(true)
      })
    return () => ctrl.abort()
  }, [version])

  if (loadError) {
    return (
      <p className="home-error" role="alert">
        Não foi possível carregar a escala. Tente de novo.
      </p>
    )
  }
  if (!schedule) return null

  // A API manda meses e eventos em ordem cronológica.
  const events = schedule.months.flatMap((m) => m.events)
  const mine = events.filter((ev) => ev.people.some((p) => p.id === userId))
  const upcoming = mine.filter((ev) => !ev.finished)
  const currentMonth = yearMonthKey(schedule.current.year, schedule.current.month)
  const served = mine.some((ev) => ev.finished && ev.arrivesAt.startsWith(currentMonth))

  const nextDay = events.find((ev) => !ev.finished)?.arrivesAt.slice(0, 10)
  // Do próximo dia com evento até o fim do mês dele. O dia entra inteiro, com o que já terminou.
  const nextEvents = nextDay
    ? events.filter((ev) => ev.arrivesAt >= nextDay && ev.arrivesAt.startsWith(nextDay.slice(0, 7)))
    : []
  const pick = (phrases: string[]) => phrases[Math.floor(luck * phrases.length)]

  return (
    <>
      {upcoming.length > 0 ? (
        <section className="home-message">
          <h2>Você vai servir:</h2>
          <ul>
            {upcoming.map((ev) => (
              <li key={ev.id}>
                {weekdayDayMonth(ev.arrivesAt.slice(0, 10))}, às {ev.arrivesAt.slice(11, 16)}
              </li>
            ))}
          </ul>
          <p>{pick(UPCOMING_PHRASES)}</p>
        </section>
      ) : (
        served && (
          <section className="home-message">
            <h2>Você já serviu este mês.</h2>
            <p>{pick(SERVED_PHRASES)}</p>
          </section>
        )
      )}

      {nextEvents.length > 0 && (
        <section className="home-next">
          <h2>{nextEvents.length === 1 ? 'Próxima escala' : 'Próximas escalas'}</h2>
          <TeamDays events={nextEvents} userId={userId} />
        </section>
      )}
    </>
  )
}

export default HomeSchedule

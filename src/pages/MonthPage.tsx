import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError, getMonth, type Month, type MonthEvent } from '../api/client'
import PageHeader from '../components/PageHeader'
import { dayLabel, monthTitle, shortDate, splitDateTime } from '../components/scheduleFormat'
import './MonthsPage.css'

const ANSWER_LABEL = { yes_no: 'Sim/não', text: 'Texto' } as const

/**
 * "domingo, 6 · 18:00–21:30 · 4 a 6 voluntários" (e "até 01:00 de 01/01"
 * quando vira o dia).
 */
function eventHint(e: MonthEvent): string {
  const arrive = splitDateTime(e.arrivesAt)
  const leave = splitDateTime(e.leavesAt)
  const day = dayLabel(arrive.date)
  const time =
    leave.date === arrive.date
      ? `${day} · ${arrive.time}–${leave.time}`
      : `${day} · ${arrive.time} até ${leave.time} de ${shortDate(leave.date).slice(0, 5)}`
  return `${time} · ${teamSize(e)}`
}

/** "4 voluntários" quando mínimo e máximo são iguais; "4 a 6 voluntários" quando não. */
function teamSize(e: MonthEvent): string {
  if (e.minVolunteers !== e.maxVolunteers) return `${e.minVolunteers} a ${e.maxVolunteers} voluntários`
  return e.minVolunteers === 1 ? '1 voluntário' : `${e.minVolunteers} voluntários`
}

/** /meses/:id: votação, perguntas extras e eventos do mês. */
function MonthPage() {
  const { id } = useParams()
  const monthId = Number(id)
  const navigate = useNavigate()

  // undefined = carregando; null = não encontrado
  const [month, setMonth] = useState<Month | null | undefined>(undefined)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    const ctrl = new AbortController()
    getMonth(monthId, ctrl.signal)
      .then(setMonth)
      .catch((err: unknown) => {
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return setMonth(null)
        if (!ctrl.signal.aborted) setLoadError(true)
        if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
      })
    return () => ctrl.abort()
  }, [monthId, navigate])

  return (
    <main className="sched">
      <PageHeader title={month ? monthTitle(month.year, month.month) : 'Formulário'} backTo="/meses" />

      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar o mês. Tente de novo.
        </p>
      )}
      {month === undefined && !loadError && <p className="sched-muted">Carregando…</p>}
      {month === null && <p className="sched-muted">Mês não encontrado.</p>}

      {month && (
        // Um só cartão branco = o formulário. A linha divide os detalhes dos eventos.
        <article className="sched-card" aria-label={`Formulário de ${monthTitle(month.year, month.month)}`}>
          <section className="sched-section" aria-labelledby="month-details">
            <h2 id="month-details" className="sched-part-title">
              Detalhes
            </h2>

            <div className="sched-section">
              <h3>Votação</h3>
              <p className="sched-muted">
                De {shortDate(month.votingStartsOn)} a {shortDate(month.votingEndsOn)}
              </p>
            </div>

            <div className="sched-section">
              <h3>Perguntas extras</h3>
              {month.questions.length === 0 ? (
                <p className="sched-muted">Nenhuma pergunta.</p>
              ) : (
                <ul className="sched-list">
                  {month.questions.map((q) => (
                    <li key={q.id} className="sched-item">
                      <span className="sched-item-text">
                        <span className="sched-item-name">{q.text}</span>
                      </span>
                      <span className="sched-badge">{ANSWER_LABEL[q.answerType]}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <Link className="button-secondary sched-link-button" to={`/meses/${month.id}/editar`}>
              Editar formulário
            </Link>
          </section>

          <hr className="sched-divider" />

          <section className="sched-section" aria-labelledby="month-events">
            <h2 id="month-events" className="sched-part-title">
              Eventos
            </h2>
            {month.events.length === 0 ? (
              <p className="sched-muted">Ainda não há eventos neste formulário.</p>
            ) : (
              <ul className="sched-list">
                {month.events.map((e) => (
                  <li key={e.id}>
                    <Link className="sched-item" to={`/meses/${month.id}/eventos/${e.id}`}>
                      <span className="sched-item-text">
                        <span className="sched-item-name">{e.name}</span>
                        <span className="sched-item-hint">{eventHint(e)}</span>
                      </span>
                      <span className="sched-chevron" aria-hidden="true">
                        ›
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link className="button-primary sched-link-button" to={`/meses/${month.id}/eventos/novo`}>
              + Adicionar evento
            </Link>
          </section>
        </article>
      )}
    </main>
  )
}

export default MonthPage

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, listMonths, type MonthSummary } from '../api/client'
import PageHeader from '../components/PageHeader'
import { dayMonth, monthTitle, shortDate } from '../components/scheduleFormat'
import './MonthsPage.css'

/** Data local do aparelho (YYYY-MM-DD) de um instante RFC 3339: 22h de Brasília continua no mesmo dia. */
function localDate(instant: string): string {
  const d = new Date(instant)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** /escala: formulários do mais recente para o mais antigo; cada um abre o passo a passo. */
function ScheduleListPage() {
  const navigate = useNavigate()
  const [months, setMonths] = useState<MonthSummary[] | null>(null)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    const ctrl = new AbortController()
    listMonths(ctrl.signal)
      .then(setMonths)
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) setLoadError(true)
        if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
      })
    return () => ctrl.abort()
  }, [navigate])

  return (
    <main className="sched">
      <PageHeader title="Gerar escala" backTo="/" />

      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar os formulários. Tente de novo.
        </p>
      )}
      {!months && !loadError && <p className="sched-muted">Carregando…</p>}
      {months?.length === 0 && <p className="sched-muted">Nenhum formulário criado ainda.</p>}

      {months && months.length > 0 && (
        <ul className="sched-list">
          {months.map((m) => (
            <li key={m.id}>
              <Link className="sched-item" to={`/escala/${m.id}`}>
                <span className="sched-item-text">
                  <span className="sched-item-name">{monthTitle(m.year, m.month)}</span>
                  <span className="sched-item-hint">
                    Votação de {shortDate(m.votingStartsOn)} a {shortDate(m.votingEndsOn)}
                  </span>
                  {m.scheduleBuiltAt && (
                    <span className="sched-item-hint">Montada em {dayMonth(localDate(m.scheduleBuiltAt))}</span>
                  )}
                </span>
                {m.scheduleBuiltAt ? (
                  <span className="sched-badge sched-badge-built">Escala montada</span>
                ) : (
                  <span className="sched-badge sched-badge-not-built">Não montada</span>
                )}
                <span className="sched-chevron" aria-hidden="true">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

export default ScheduleListPage

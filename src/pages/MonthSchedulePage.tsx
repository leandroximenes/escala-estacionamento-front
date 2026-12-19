import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { getMonthSchedule, type BuiltMonth, type MonthSchedule } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import PageHeader from '../components/PageHeader'
import { monthTitle, yearMonthKey } from '../components/scheduleFormat'
import TeamDays from '../components/TeamDays'
import './MonthsPage.css'
import './MonthSchedulePage.css'

/** Onde a tela abre: no mês atual; se não foi montado, no próximo que foi; sem próximo, no mais recente. */
function startIndex({ current, months }: MonthSchedule) {
  const now = yearMonthKey(current.year, current.month)
  const i = months.findIndex((m) => yearMonthKey(m.year, m.month) >= now)
  return i >= 0 ? i : Math.max(months.length - 1, 0)
}

/** /escala-do-mes: os times de todos, um mês por vez, entre todos os já montados. */
function MonthSchedulePage() {
  const { state } = useAuth()
  const [months, setMonths] = useState<BuiltMonth[] | null>(null)
  const [index, setIndex] = useState(0)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    const ctrl = new AbortController()
    getMonthSchedule(ctrl.signal)
      .then((schedule) => {
        setMonths(schedule.months)
        setIndex(startIndex(schedule))
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setLoadError(true)
      })
    return () => ctrl.abort()
  }, [])

  // Sem sessão (ou se ela expirar aqui), volta para a home, que tem o login.
  if (state.status !== 'authenticated') return <Navigate to="/" replace />
  const current = months?.[index]

  return (
    <main className="sched">
      <PageHeader title="Escala do mês" backTo="/" />

      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar a escala. Tente de novo.
        </p>
      )}
      {!months && !loadError && <p className="sched-muted">Carregando…</p>}
      {months?.length === 0 && <p className="sched-muted">Nenhuma escala montada ainda.</p>}

      {months && current && (
        <>
          <nav className="month-nav" aria-label="Mês">
            <button type="button" aria-label="Mês anterior" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              ‹
            </button>
            <h2 aria-live="polite">{monthTitle(current.year, current.month)}</h2>
            <button
              type="button"
              aria-label="Próximo mês"
              disabled={index === months.length - 1}
              onClick={() => setIndex(index + 1)}
            >
              ›
            </button>
          </nav>
          <TeamDays events={current.events} userId={state.user.id} />
        </>
      )}
    </main>
  )
}

export default MonthSchedulePage

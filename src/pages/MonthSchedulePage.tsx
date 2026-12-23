import { useEffect, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { getMonthSchedule, type BuiltMonth, type MonthSchedule } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import PageHeader from '../components/PageHeader'
import { monthTitle, yearMonthKey } from '../components/scheduleFormat'
import TeamDays from '../components/TeamDays'
import './MonthsPage.css'
import './MonthSchedulePage.css'

/** Onde a tela abre: no mês pedido ("2027-01"); sem ele, no atual; se não foi montado, no próximo que foi; sem próximo, no mais recente. */
function startIndex({ current, months }: MonthSchedule, wanted: string | null) {
  const asked = months.findIndex((m) => yearMonthKey(m.year, m.month) === wanted)
  if (asked >= 0) return asked
  const now = yearMonthKey(current.year, current.month)
  const i = months.findIndex((m) => yearMonthKey(m.year, m.month) >= now)
  return i >= 0 ? i : Math.max(months.length - 1, 0)
}

/**
 * /escala-do-mes: os times de todos, um mês por vez, entre todos os já montados.
 * Com `adjust`, é /ajustar-escala (só admin): a mesma lista, com "Editar" em cada evento.
 */
function MonthSchedulePage({ adjust = false }: { adjust?: boolean }) {
  const { state } = useAuth()
  const [params] = useSearchParams()
  const wanted = params.get('mes')
  const [months, setMonths] = useState<BuiltMonth[] | null>(null)
  const [index, setIndex] = useState(0)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    const ctrl = new AbortController()
    getMonthSchedule(ctrl.signal)
      .then((schedule) => {
        setMonths(schedule.months)
        setIndex(startIndex(schedule, wanted))
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setLoadError(true)
      })
    return () => ctrl.abort()
  }, [wanted])

  const shown = months?.[index]

  // Sem sessão (ou se ela expirar aqui), volta para a home, que tem o login.
  if (state.status !== 'authenticated') return <Navigate to="/" replace />

  return (
    <main className="sched">
      <PageHeader title={adjust ? 'Ajustar escala' : 'Escala do mês'} backTo="/" />

      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar a escala. Tente de novo.
        </p>
      )}
      {!months && !loadError && <p className="sched-muted">Carregando…</p>}
      {months?.length === 0 && <p className="sched-muted">Nenhuma escala montada ainda.</p>}

      {months && shown && (
        <>
          <nav className="month-nav" aria-label="Mês">
            <button type="button" aria-label="Mês anterior" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              ‹
            </button>
            <h2 aria-live="polite">{monthTitle(shown.year, shown.month)}</h2>
            <button
              type="button"
              aria-label="Próximo mês"
              disabled={index === months.length - 1}
              onClick={() => setIndex(index + 1)}
            >
              ›
            </button>
          </nav>
          <TeamDays events={shown.events} userId={state.user.id} editTo={adjust ? (id) => `/ajustar-escala/${id}` : undefined} />
        </>
      )}
    </main>
  )
}

export default MonthSchedulePage

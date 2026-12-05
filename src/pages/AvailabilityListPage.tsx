import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { listAvailability, type AvailabilitySummary } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { EXCUSED_MESSAGE } from '../components/excused'
import PageHeader from '../components/PageHeader'
import Toast from '../components/Toast'
import { dayMonth, monthTitle } from '../components/scheduleFormat'
import './MonthsPage.css'
import './AvailabilityPage.css'

/** Estado de navegação que o formulário manda ao salvar. */
export type AvailabilitySavedState = { saved?: string }

/** Selo e dica de cada item, pela situação da votação. */
function statusOf(f: AvailabilitySummary): { badge: string; tone: string; hint: string } {
  switch (f.status) {
    case 'upcoming':
      return { badge: 'Em breve', tone: 'upcoming', hint: `Abre em ${dayMonth(f.votingStartsOn)}` }
    case 'closed':
      return { badge: 'Encerrado', tone: 'closed', hint: `Votação encerrada em ${dayMonth(f.votingEndsOn)}` }
    default:
      return f.answered
        ? { badge: 'Respondido', tone: 'answered', hint: `Responda até ${dayMonth(f.votingEndsOn)}` }
        : { badge: 'Pendente', tone: 'pending', hint: `Responda até ${dayMonth(f.votingEndsOn)}` }
  }
}

/** /disponibilidade: todos os formulários do mês, para qualquer usuário logado. */
function AvailabilityListPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [forms, setForms] = useState<AvailabilitySummary[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const saved = (location.state as AvailabilitySavedState | null)?.saved
  const { state: auth } = useAuth()
  // O dispensado da escala não recebe formulários: nem chama a API.
  const excused = auth.status === 'authenticated' && auth.user.status === 'excused'

  useEffect(() => {
    if (excused) return
    const ctrl = new AbortController()
    listAvailability(ctrl.signal)
      .then(setForms)
      .catch(() => {
        if (!ctrl.signal.aborted) setLoadError(true)
      })
    return () => ctrl.abort()
  }, [excused])

  // Estável, para o Toast não reiniciar o tempo de fechar a cada render.
  // Limpa o state da navegação: voltar a esta tela não repete o aviso.
  const closeToast = useCallback(() => navigate('.', { replace: true, state: null }), [navigate])

  return (
    <main className="sched">
      <PageHeader title="Minha disponibilidade" backTo="/" />

      {saved && <Toast kind="ok" text={`Resposta de ${saved} enviada.`} onClose={closeToast} autoCloseMs={4000} />}

      {excused && (
        <p className="avail-notice" role="status">
          {EXCUSED_MESSAGE}
        </p>
      )}
      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar os formulários. Tente de novo.
        </p>
      )}
      {!forms && !loadError && !excused && <p className="sched-muted">Carregando…</p>}
      {forms?.length === 0 && <p className="sched-muted">Ainda não há formulários.</p>}

      {forms && forms.length > 0 && (
        <ul className="sched-list">
          {forms.map((f) => {
            const s = statusOf(f)
            return (
              <li key={f.monthId}>
                <Link className="sched-item" to={`/disponibilidade/${f.monthId}`}>
                  <span className="sched-item-text">
                    <span className="sched-item-name">{monthTitle(f.year, f.month)}</span>
                    <span className="sched-item-hint">{s.hint}</span>
                  </span>
                  <span className={`sched-badge avail-badge-${s.tone}`}>{s.badge}</span>
                  <span className="sched-chevron" aria-hidden="true">
                    ›
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}

export default AvailabilityListPage

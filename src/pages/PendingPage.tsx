import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError, getPending, type PendingList } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import NoCoordinator from '../components/NoCoordinator'
import OpenSwaps from '../components/OpenSwaps'
import PageHeader from '../components/PageHeader'
import PendingSection from '../components/PendingSection'
import { dayMonth, monthTitle } from '../components/scheduleFormat'
import { pendingReminder, signupReminder, whatsappLink } from '../components/whatsapp'
import './AdminPage.css'
import './MonthsPage.css'
import './PendingPage.css'

/**
 * /pendencias (só admin): quem ainda não respondeu os formulários em votação
 * e quem ainda não finalizou o cadastro. Antes, as trocas aguardando
 * resposta e os times sem coordenador.
 */
function PendingPage() {
  const { state } = useAuth()
  const navigate = useNavigate()
  const me = state.status === 'authenticated' ? state.user : null

  const [data, setData] = useState<PendingList | null>(null)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    const ctrl = new AbortController()
    getPending(ctrl.signal)
      .then(setData)
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) setLoadError(true)
        if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
      })
    return () => ctrl.abort()
  }, [navigate])

  const months = data?.months
  const incomplete = data?.incompleteProfiles ?? []

  return (
    <main className="admin">
      <PageHeader title="Pendências" backTo="/" />

      {me && <OpenSwaps myId={me.id} />}
      <NoCoordinator />

      {loadError && (
        <p className="admin-error" role="alert">
          Não foi possível carregar as pendências. Tente de novo.
        </p>
      )}
      {!data && !loadError && <p className="admin-loading">Carregando…</p>}

      {months?.length === 0 && <p className="pending-empty">Nenhuma votação aberta no momento.</p>}

      {months?.map((m) => (
        <PendingSection
          key={m.id}
          title={monthTitle(m.year, m.month)}
          subtitle={`Votação até ${dayMonth(m.votingEndsOn)}${m.pendingCount > 0 ? ` · faltam ${m.pendingCount}` : ''}`}
          defaultOpen={m.pendingCount === 0} // só a frase "Todos responderam"
        >
          {m.pendingCount === 0 ? (
            <p className="pending-done">Todos responderam ✓</p>
          ) : (
            <ul className="admin-list">
              {m.pending.map((u) => {
                const isMe = u.id === me?.id
                return (
                  <li key={u.id} className="admin-user">
                    <Avatar user={u} size={44} />
                    <div className="admin-user-text">
                      <span className="admin-user-name">
                        {u.name}
                        {isMe && <span className="admin-you"> (você)</span>}
                      </span>
                    </div>
                    {!isMe && u.whatsapp && (
                      <a
                        className="icon-button icon-button-whatsapp"
                        href={whatsappLink(u.whatsapp, pendingReminder(u.name, m.month, m.votingEndsOn))}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Cobrar ${u.name} no WhatsApp`}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.8L4 20z" />
                          <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2L9 9.5z" />
                        </svg>
                      </a>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </PendingSection>
      ))}

      {incomplete.length > 0 && (
        <PendingSection title="Cadastro não finalizado" subtitle={`faltam ${incomplete.length}`}>
          <ul className="admin-list">
            {incomplete.map((u) => {
              const isMe = u.id === me?.id
              return (
                <li key={u.id} className="admin-user">
                  <Avatar user={u} size={44} />
                  <div className="admin-user-text">
                    <span className="admin-user-name">
                      {u.name}
                      {isMe && <span className="admin-you"> (você)</span>}
                    </span>
                    {!u.hasLogin && <span className="admin-user-note">ainda não entrou</span>}
                  </div>
                  {!isMe && u.whatsapp && (
                    <a
                      className="icon-button icon-button-whatsapp"
                      href={whatsappLink(u.whatsapp, signupReminder(u.name, window.location.origin))}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Chamar ${u.name} no WhatsApp para finalizar o cadastro`}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.8L4 20z" />
                        <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2L9 9.5z" />
                      </svg>
                    </a>
                  )}
                </li>
              )
            })}
          </ul>
        </PendingSection>
      )}
    </main>
  )
}

export default PendingPage

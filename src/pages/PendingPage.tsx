import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ApiError, getPending, type PendingList } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import PageHeader from '../components/PageHeader'
import RuleText from '../components/RuleText'
import Toast from '../components/Toast'
import { dayMonth, monthTitle } from '../components/scheduleFormat'
import { pendingReminder, signupReminder, whatsappLink } from '../components/whatsapp'
import './AdminPage.css'
import './MonthsPage.css'
import './PendingPage.css'
import type { ReviewOutcome, ReviewOutcomeState } from './ProposalReviewPage'

const OUTCOME_TEXT: Record<ReviewOutcome, string> = {
  approved: 'Regra aprovada.',
  archived: 'Proposta arquivada.',
  already_decided: 'Esta proposta já foi decidida.',
}

/**
 * /pendencias (só admin): quem ainda não respondeu os formulários em votação,
 * as regras propostas pelos voluntários e quem ainda não finalizou o cadastro.
 */
function PendingPage() {
  const { state } = useAuth()
  const navigate = useNavigate()
  const me = state.status === 'authenticated' ? state.user : null

  const location = useLocation()
  const [data, setData] = useState<PendingList | null>(null)
  const [loadError, setLoadError] = useState(false)
  // Volta da revisão de uma proposta: mostra o aviso uma vez.
  const outcome = (location.state as ReviewOutcomeState | null)?.outcome
  // Limpa o state da navegação: voltar a esta tela não repete o aviso.
  const closeOutcome = useCallback(() => navigate('.', { replace: true, state: null }), [navigate])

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
  const proposals = data?.ruleProposals

  return (
    <main className="admin">
      <PageHeader title="Pendências" backTo="/" />

      {loadError && (
        <p className="admin-error" role="alert">
          Não foi possível carregar as pendências. Tente de novo.
        </p>
      )}
      {!data && !loadError && <p className="admin-loading">Carregando…</p>}

      {months?.length === 0 && <p className="pending-empty">Nenhuma votação aberta no momento.</p>}

      {months?.map((m) => (
        <section key={m.id} className="pending-month" aria-labelledby={`pending-${m.id}`}>
          <h2 id={`pending-${m.id}`} className="pending-title">
            {monthTitle(m.year, m.month)}
          </h2>
          <p className="pending-subtitle">
            Votação até {dayMonth(m.votingEndsOn)}
            {m.pendingCount > 0 && ` · faltam ${m.pendingCount}`}
          </p>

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
        </section>
      ))}

      {proposals && (
        <section className="pending-month" aria-labelledby="pending-proposals">
          <h2 id="pending-proposals" className="pending-title">
            Regras propostas
          </h2>
          {proposals.length === 0 ? (
            <p className="pending-subtitle">Sem proposta de regras pelos voluntários</p>
          ) : (
            <>
              <p className="pending-subtitle">Toque numa proposta para aprovar ou arquivar.</p>
              <ul className="admin-list">
                {proposals.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="pending-proposal" onClick={() => navigate(`/pendencias/propostas/${p.id}`)}>
                      <RuleText text={p.text} mentions={p.mentions} />
                      <span className="pending-proposal-meta">
                        {p.proposedBy.name} · {monthTitle(p.month.year, p.month.month)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {incomplete.length > 0 && (
        <section className="pending-month" aria-labelledby="pending-signup">
          <h2 id="pending-signup" className="pending-title">
            Cadastro não finalizado
          </h2>
          <p className="pending-subtitle">faltam {incomplete.length}</p>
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
        </section>
      )}
      {outcome && (
        <Toast
          kind={outcome === 'already_decided' ? 'error' : 'ok'}
          text={OUTCOME_TEXT[outcome]}
          onClose={closeOutcome}
          autoCloseMs={4000}
        />
      )}
    </main>
  )
}

export default PendingPage

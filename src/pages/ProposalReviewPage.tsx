import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  ApiError,
  approveRuleProposal,
  archiveRuleProposal,
  getPending,
  getPeople,
  type MentionPerson,
  type PendingRuleProposal,
  type RuleTextError,
} from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'
import MentionTextarea from '../components/MentionTextarea'
import PageHeader from '../components/PageHeader'
import { RULE_MAX_LENGTH, RULE_TEXT_ERRORS, ruleLength } from '../components/ruleMentions'
import { monthTitle } from '../components/scheduleFormat'
import './MonthsPage.css'

/** Como terminou a revisão: /pendencias mostra o aviso uma vez. */
export type ReviewOutcome = 'approved' | 'archived' | 'already_decided'
export type ReviewOutcomeState = { outcome?: ReviewOutcome }

/**
 * /pendencias/propostas/:id (só admin): revisão de uma proposta de regra.
 * O admin pode ajustar o texto e o "Apenas para a próxima escala" antes de
 * aprovar, ou arquivar (com confirmação). Ao terminar, volta para /pendencias.
 */
function ProposalReviewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [proposal, setProposal] = useState<PendingRuleProposal | null>(null)
  const [people, setPeople] = useState<MentionPerson[]>([])
  const [loadError, setLoadError] = useState(false)

  const back = (outcome: ReviewOutcome) => {
    const state: ReviewOutcomeState = { outcome }
    navigate('/pendencias', { replace: true, state })
  }

  useEffect(() => {
    const ctrl = new AbortController()
    // Não há rota para uma proposta só: busca as pendências e acha pelo id.
    // Se ela não está mais lá, já foi decidida (ou nunca existiu).
    getPending(ctrl.signal)
      .then((data) => {
        const found = data.ruleProposals.find((p) => String(p.id) === id)
        if (!found) {
          const state: ReviewOutcomeState = { outcome: 'already_decided' }
          return navigate('/pendencias', { replace: true, state })
        }
        setProposal(found)
      })
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) setLoadError(true)
        if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
      })
    // Pessoas para as menções. Sem elas, a revisão funciona sem a lista.
    getPeople(ctrl.signal)
      .then(setPeople)
      .catch(() => {})
    return () => ctrl.abort()
  }, [id, navigate])

  return (
    <main className="sched">
      <PageHeader title="Revisar proposta" backTo="/pendencias" />

      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar. Tente de novo.
        </p>
      )}
      {!proposal && !loadError && <p className="sched-muted">Carregando…</p>}

      {proposal && (
        <section className="sched-card">
          <ReviewForm proposal={proposal} people={people} onDone={back} />
        </section>
      )}
    </main>
  )
}

function ReviewForm({
  proposal,
  people,
  onDone,
}: {
  proposal: PendingRuleProposal
  people: MentionPerson[]
  onDone: (outcome: ReviewOutcome) => void
}) {
  const [stored, setStored] = useState(proposal.text)
  const [nextOnly, setNextOnly] = useState(proposal.nextScheduleOnly)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmArchive, setConfirmArchive] = useState(false)

  const fail = (err: unknown) => {
    if (err instanceof ApiError && err.code === 'already_decided') return onDone('already_decided')
    const code = err instanceof ApiError ? (err.fields?.text as RuleTextError | undefined) : undefined
    setError(code && RULE_TEXT_ERRORS[code] ? RULE_TEXT_ERRORS[code] : 'Não foi possível salvar. Tente de novo.')
    setBusy(false)
  }

  const approve = async () => {
    const length = ruleLength(stored)
    if (length === 0) return setError(RULE_TEXT_ERRORS.required)
    if (length > RULE_MAX_LENGTH) return setError(RULE_TEXT_ERRORS.too_long)
    setError(null)
    setBusy(true)
    try {
      await approveRuleProposal(proposal.id, { text: stored, nextScheduleOnly: nextOnly })
      onDone('approved')
    } catch (err) {
      fail(err)
    }
  }

  const archive = async () => {
    setConfirmArchive(false)
    setBusy(true)
    try {
      await archiveRuleProposal(proposal.id)
      onDone('archived')
    } catch (err) {
      fail(err)
    }
  }

  return (
    <div className="rule-editor">
      <p className="sched-muted">
        Proposta de {proposal.proposedBy.name} · {monthTitle(proposal.month.year, proposal.month.month)}
      </p>

      <MentionTextarea
        label="Regra"
        people={people}
        initialText={proposal.text}
        initialMentions={proposal.mentions}
        onChange={(s) => {
          setStored(s)
          setError(null)
        }}
        error={error}
        autoFocus
        showMentioned
      />

      <label className="rule-check">
        <input type="checkbox" checked={nextOnly} onChange={(e) => setNextOnly(e.target.checked)} />
        <span>
          Apenas para a próxima escala
          <span className="rule-check-hint">Sem marcar, a regra vale para todas as escalas.</span>
        </span>
      </label>

      <button type="button" className="button-primary" disabled={busy} onClick={() => void approve()}>
        {busy ? 'Salvando…' : 'Aprovar'}
      </button>
      <button type="button" className="button-secondary" disabled={busy} onClick={() => setConfirmArchive(true)}>
        Arquivar
      </button>

      <ConfirmDialog
        open={confirmArchive}
        title="Arquivar proposta?"
        message="Ela não vira regra e sai das pendências. O voluntário não é avisado."
        confirmLabel="Arquivar"
        danger
        onConfirm={() => void archive()}
        onCancel={() => setConfirmArchive(false)}
      />
    </div>
  )
}

export default ProposalReviewPage

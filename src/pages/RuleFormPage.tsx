import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ApiError, getPeople, listRules, type MentionPerson, type Rule } from '../api/client'
import PageHeader from '../components/PageHeader'
import RuleEditor from '../components/RuleEditor'
import './MonthsPage.css'
import './RulesPage.css'

/** Aviso que a lista de regras mostra ao voltar do formulário. */
export type RuleSavedState = { saved?: boolean }

/**
 * /regras/nova e /regras/:id/editar: formulário de uma regra, com menções `@`.
 * Ao salvar, volta para /regras. Só admin.
 */
function RuleFormPage() {
  const { id } = useParams()
  const editing = id !== undefined
  const navigate = useNavigate()
  const [people, setPeople] = useState<MentionPerson[] | null>(null)
  const [rule, setRule] = useState<Rule | undefined>(undefined)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    const ctrl = new AbortController()
    // Não há rota para uma regra só: a edição busca a lista e acha pelo id.
    Promise.all([getPeople(ctrl.signal), editing ? listRules(ctrl.signal) : Promise.resolve(null)])
      .then(([activePeople, list]) => {
        if (list) {
          const found = list.rules.find((r) => String(r.id) === id)
          if (!found) return navigate('/regras', { replace: true })
          setRule(found)
        }
        setPeople(activePeople) // a API já traz só os ativos com nome
      })
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) setLoadError(true)
        if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
      })
    return () => ctrl.abort()
  }, [id, editing, navigate])

  const saved = () => {
    const state: RuleSavedState = { saved: true }
    navigate('/regras', { replace: true, state })
  }

  return (
    <main className="sched">
      <PageHeader title={editing ? 'Editar regra' : 'Nova regra'} backTo="/regras" />

      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar. Tente de novo.
        </p>
      )}
      {!people && !loadError && <p className="sched-muted">Carregando…</p>}

      {people && (
        <section className="sched-card">
          <RuleEditor rule={rule} people={people} onSaved={saved} />
        </section>
      )}
    </main>
  )
}

export default RuleFormPage

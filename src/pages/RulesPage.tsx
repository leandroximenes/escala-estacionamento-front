import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ApiError, listRules, setRuleActive, type Rule } from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'
import PageHeader from '../components/PageHeader'
import { ruleSegments } from '../components/ruleMentions'
import Toast from '../components/Toast'
import './MonthsPage.css'
import type { RuleSavedState } from './RuleFormPage'
import './RulesPage.css'

// "03/12/2026 14:32:07" no horário de Brasília, seja qual for o fuso do celular.
const stampFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function stamp(iso: string): string {
  const p = Object.fromEntries(stampFormat.formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}:${p.second}`
}

/** Texto da regra com as menções trocadas pelo nome atual, em destaque. */
function RuleText({ rule }: { rule: Rule }) {
  return (
    <p className="rule-text">
      {ruleSegments(rule.text, rule.mentions).map((s, i) =>
        s.kind === 'text' ? (
          s.text
        ) : (
          <strong key={i} className="rule-mention">
            @{s.name}
          </strong>
        ),
      )}
    </p>
  )
}

/** /regras: regras da escala, em itens numerados, com menções às pessoas. Só admin. */
function RulesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [rules, setRules] = useState<Rule[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [confirmOff, setConfirmOff] = useState<Rule | null>(null)
  const [busy, setBusy] = useState<number | null>(null) // id da regra sendo ativada/desativada
  const [feedback, setFeedback] = useState<{ id: number; kind: 'ok' | 'error'; text: string } | null>(null)
  const closeFeedback = useCallback(() => setFeedback(null), [])
  // Volta do formulário: mostra "Salvo." uma vez.
  const savedForm = (location.state as RuleSavedState | null)?.saved
  // Limpa o state da navegação: voltar a esta tela não repete o aviso.
  const closeSaved = useCallback(() => navigate('.', { replace: true, state: null }), [navigate])

  useEffect(() => {
    const ctrl = new AbortController()
    listRules(ctrl.signal)
      .then((list) => setRules(list.rules))
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) setLoadError(true)
        if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
      })
    return () => ctrl.abort()
  }, [navigate])

  const replace = (rule: Rule) =>
    setRules((list) => {
      if (!list) return list
      return list.some((r) => r.id === rule.id) ? list.map((r) => (r.id === rule.id ? rule : r)) : [...list, rule]
    })

  const toggle = async (rule: Rule, active: boolean) => {
    setConfirmOff(null)
    setBusy(rule.id)
    try {
      replace(await setRuleActive(rule.id, active))
      setFeedback({ id: Date.now(), kind: 'ok', text: 'Salvo.' })
    } catch {
      setFeedback({ id: Date.now(), kind: 'error', text: 'Não foi possível salvar. Tente de novo.' })
    } finally {
      setBusy(null)
    }
  }

  const active = rules?.filter((r) => r.active) ?? []
  const nextOnly = active.filter((r) => r.nextScheduleOnly)
  const general = active.filter((r) => !r.nextScheduleOnly)
  const inactive = rules?.filter((r) => !r.active) ?? []

  const activeList = (list: Rule[]) => (
    <ol className="rule-list">
      {list.map((r, i) => (
        <li key={r.id} className="rule-item">
          <span className="rule-number" aria-hidden="true">
            {i + 1}.
          </span>
          <div className="rule-body">
            <RuleText rule={r} />
            <p className="rule-meta">
              alterada em {stamp(r.updatedAt)} por {r.updatedBy.name}
            </p>
            <div className="rule-actions">
              <button type="button" className="button-secondary" onClick={() => navigate(`/regras/${r.id}/editar`)}>
                Editar
              </button>
              <button
                type="button"
                className="button-link"
                disabled={busy === r.id}
                onClick={() => setConfirmOff(r)}
              >
                Desativar
              </button>
            </div>
          </div>
        </li>
      ))}
    </ol>
  )

  return (
    <main className="sched">
      <PageHeader title="Regras da escala" backTo="/" />

      <div className="sched-actions">
        <button type="button" className="button-primary" onClick={() => navigate('/regras/nova')}>
          + Adicionar regra
        </button>
      </div>

      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar as regras. Tente de novo.
        </p>
      )}
      {!rules && !loadError && <p className="sched-muted">Carregando…</p>}
      {rules && active.length === 0 && <p className="sched-muted">Nenhuma regra ativa.</p>}

      {nextOnly.length > 0 && (
        <section className="rule-section rule-section-next" aria-labelledby="rules-next">
          <h2 id="rules-next">Apenas para a próxima escala</h2>
          <p className="rule-section-hint">Valem só para a próxima escala. Desative as que já foram usadas.</p>
          {activeList(nextOnly)}
        </section>
      )}

      {general.length > 0 && (
        <section className="rule-section" aria-labelledby="rules-general">
          <h2 id="rules-general">Regras gerais</h2>
          {activeList(general)}
        </section>
      )}

      {inactive.length > 0 && (
        <details className="rule-section rule-inactive">
          <summary>Desativadas ({inactive.length})</summary>
          <ul className="rule-list">
            {inactive.map((r) => (
              <li key={r.id} className="rule-item">
                <div className="rule-body">
                  <RuleText rule={r} />
                  <p className="rule-meta">
                    alterada em {stamp(r.updatedAt)} por {r.updatedBy.name}
                  </p>
                  <div className="rule-actions">
                    <button
                      type="button"
                      className="button-secondary"
                      disabled={busy === r.id}
                      onClick={() => void toggle(r, true)}
                    >
                      Reativar
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}


      <ConfirmDialog
        open={confirmOff !== null}
        title="Desativar regra?"
        message="Ela deixa de valer e vai para “Desativadas”. Dá para reativar depois."
        confirmLabel="Desativar"
        danger
        onConfirm={() => confirmOff && void toggle(confirmOff, false)}
        onCancel={() => setConfirmOff(null)}
      />

      {savedForm && <Toast kind="ok" text="Salvo." onClose={closeSaved} autoCloseMs={3000} />}

      {feedback && (
        <Toast
          key={feedback.id}
          kind={feedback.kind}
          text={feedback.text}
          onClose={closeFeedback}
          autoCloseMs={feedback.kind === 'ok' ? 3000 : undefined}
        />
      )}
    </main>
  )
}

export default RulesPage

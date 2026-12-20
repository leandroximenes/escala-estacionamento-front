import { useState, type FormEvent } from 'react'
import { ApiError, createRule, updateRule, type MentionPerson, type Rule, type RuleTextError } from '../api/client'
import MentionTextarea from './MentionTextarea'
import { RULE_MAX_LENGTH, RULE_TEXT_ERRORS, ruleLength } from './ruleMentions'

type Props = {
  /** Regra em edição; sem valor, cria uma nova. */
  rule?: Rule
  /** Usuários ativos (inclusive pré-cadastrados), para as menções. */
  people: MentionPerson[]
  onSaved: (rule: Rule) => void
}

/**
 * Formulário da regra (tela RuleFormPage): texto com menções `@`
 * (MentionTextarea), contador e "Apenas para a próxima escala".
 */
function RuleEditor({ rule, people, onSaved }: Props) {
  const [stored, setStored] = useState(rule?.text ?? '')
  const [nextOnly, setNextOnly] = useState(rule?.nextScheduleOnly ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const length = ruleLength(stored)
    if (length === 0) return setError(RULE_TEXT_ERRORS.required)
    if (length > RULE_MAX_LENGTH) return setError(RULE_TEXT_ERRORS.too_long)
    setError(null)
    setSaving(true)
    try {
      const input = { text: stored, nextScheduleOnly: nextOnly }
      onSaved(rule ? await updateRule(rule.id, input) : await createRule(input))
    } catch (err) {
      const code = err instanceof ApiError ? (err.fields?.text as RuleTextError | undefined) : undefined
      setError(code && RULE_TEXT_ERRORS[code] ? RULE_TEXT_ERRORS[code] : 'Não foi possível salvar. Tente de novo.')
      setSaving(false)
    }
  }

  return (
    <form className="rule-editor" onSubmit={submit} noValidate>
      <MentionTextarea
        label="Regra"
        placeholder="Ex.: @Fulano não serve em dois domingos seguidos"
        people={people}
        initialText={rule?.text}
        initialMentions={rule?.mentions}
        onChange={setStored}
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

      <button type="submit" className="button-primary" disabled={saving}>
        {saving ? 'Salvando…' : 'Salvar'}
      </button>
    </form>
  )
}

export default RuleEditor

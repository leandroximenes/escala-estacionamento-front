import type { Person } from '../api/client'
import { ruleSegments } from './ruleMentions'
import './RuleText.css'

/** Texto de uma regra (ou proposta) com as menções trocadas pelo nome atual, em destaque. */
function RuleText({ text, mentions }: { text: string; mentions: Person[] }) {
  return (
    <p className="rule-text">
      {ruleSegments(text, mentions).map((s, i) =>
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

export default RuleText

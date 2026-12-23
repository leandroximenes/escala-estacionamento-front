import { useState } from 'react'
import type { TeamCandidate } from '../api/client'
import './CandidateList.css'

const FILTERS = {
  notScheduled: { label: 'Não foi escalado no mês', keep: (c: TeamCandidate) => c.otherEvents.length === 0 },
  notBlocked: { label: 'Pode neste dia', keep: (c: TeamCandidate) => !c.blocked },
  canCoordinate: { label: 'Pode coordenar', keep: (c: TeamCandidate) => c.canCoordinate },
}

/** O que é comum a muita gente vira ícone; a legenda, sempre à vista, diz o que é cada um. */
const MARKS: { icon: string; label: string; has: (c: TeamCandidate) => boolean }[] = [
  { icon: '✅', label: 'Pode neste dia', has: (c) => c.answered && !c.blocked },
  { icon: '🚫', label: 'Não pode neste dia', has: (c) => c.blocked },
  { icon: '⭐', label: 'Pode coordenar', has: (c) => c.canCoordinate },
  { icon: '🌱', label: 'Não foi escalado no mês', has: (c) => c.otherEvents.length === 0 },
  { icon: '❓', label: 'Não respondeu o formulário', has: (c) => !c.answered },
  { icon: '📝', label: 'Não terminou o cadastro', has: (c) => !c.profileComplete },
]

/** Nome, ícones e, em texto, o que é só daquela pessoa (os dias em que serve, a dupla). */
function CandidateInfo({ person, details }: { person: TeamCandidate; details: string[] }) {
  const times = person.otherEvents.length
  return (
    <span className="candidate-option-text">
      <span>
        {person.name}
        {times > 0 && (
          <span className="candidate-times" aria-label={`, ${times} no mês`}>
            {' '}
            ({times})
          </span>
        )}
      </span>
      <span className="candidate-marks">
        {MARKS.filter((m) => m.has(person)).map((m) => (
          <span key={m.icon} role="img" aria-label={m.label} title={m.label}>
            {m.icon}
          </span>
        ))}
      </span>
      {details.map((d) => (
        <span key={d} className="candidate-detail">
          {d}
        </span>
      ))}
    </span>
  )
}

export type CandidateFilter = keyof typeof FILTERS

const FILTER_KEYS = Object.keys(FILTERS) as CandidateFilter[]

type Props = {
  candidates: TeamCandidate[]
  /** Filtros ligados ao abrir. A lista é recriada a cada abertura, e eles voltam ao padrão. */
  defaultFilters: CandidateFilter[]
  /** O que vai em texto, uma linha cada. */
  detailsFor: (person: TeamCandidate) => string[]
} & (
  | { /** Uma só pessoa: tocar já escolhe. */ onPick: (person: TeamCandidate) => void; onAdd?: never }
  | { /** Várias: marca com checkbox e confirma no botão do pé. */ onAdd: (people: TeamCandidate[]) => void; onPick?: never }
)

/** Quem pode entrar no time, com filtros que se somam e a contagem de quantos aparecem. */
function CandidateList({ candidates, defaultFilters, detailsFor, onPick, onAdd }: Props) {
  const [picked, setPicked] = useState<number[]>([])
  const [active, setActive] = useState(defaultFilters)
  // Quem já foi marcado continua à vista: ninguém entra no time escondido por um filtro.
  const shown = candidates.filter((c) => picked.includes(c.id) || active.every((f) => FILTERS[f].keep(c)))

  if (candidates.length === 0) {
    return <p className="sched-muted">Todas as pessoas ativas já estão no time.</p>
  }

  const toggle = (f: CandidateFilter) =>
    setActive((now) => (now.includes(f) ? now.filter((x) => x !== f) : [...now, f]))

  const togglePicked = (id: number) =>
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]))

  return (
    <>
      <ul className="candidate-legend" aria-label="Legenda">
        {MARKS.map((m) => (
          <li key={m.icon}>
            <span aria-hidden="true">{m.icon}</span> {m.label}
          </li>
        ))}
      </ul>
      <fieldset className="candidate-filters">
        <legend>Mostrar só quem:</legend>
        {FILTER_KEYS.map((f) => (
          <label key={f} className="candidate-filter">
            <input type="checkbox" checked={active.includes(f)} onChange={() => toggle(f)} />
            {FILTERS[f].label}
          </label>
        ))}
        {/* Só anuncia o que vem com a escala de folga. */}
        <label className="candidate-filter candidate-filter-soon">
          <input type="checkbox" disabled />
          Folgou mês passado <small>Em breve</small>
        </label>
      </fieldset>
      <p className="candidate-count" role="status">
        {shown.length} de {candidates.length} {candidates.length === 1 ? 'pessoa' : 'pessoas'}
      </p>
      {shown.length === 0 && (
        <div className="candidate-empty">
          <p className="sched-muted">Ninguém com esses filtros.</p>
          <button type="button" className="button-secondary" onClick={() => setActive([])}>
            Mostrar todos
          </button>
        </div>
      )}
      {onPick &&
        shown.map((c) => (
          <button key={c.id} type="button" className="date-option candidate-option" onClick={() => onPick(c)}>
            <CandidateInfo person={c} details={detailsFor(c)} />
          </button>
        ))}
      {onAdd && (
        <>
          {shown.map((c) => (
            <label key={c.id} className="date-option candidate-option">
              <input type="checkbox" checked={picked.includes(c.id)} onChange={() => togglePicked(c.id)} />
              <CandidateInfo person={c} details={detailsFor(c)} />
            </label>
          ))}
          <div className="candidate-add">
            <button
              type="button"
              className="button-primary"
              disabled={picked.length === 0}
              onClick={() => onAdd(candidates.filter((c) => picked.includes(c.id)))}
            >
              {picked.length === 0
                ? 'Marque quem entra'
                : `Adicionar ${picked.length} ${picked.length === 1 ? 'pessoa' : 'pessoas'}`}
            </button>
          </div>
        </>
      )}
    </>
  )
}

export default CandidateList

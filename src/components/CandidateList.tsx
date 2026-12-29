import { useState } from 'react'
import type { TeamCandidate } from '../api/client'
import './CandidateList.css'

const FILTERS = {
  notScheduled: { label: 'Não foi escalado no mês', keep: (c: TeamCandidate) => c.otherEvents.length === 0 },
  notBlocked: { label: 'Pode neste dia', keep: (c: TeamCandidate) => !c.blocked },
  canCoordinate: { label: 'Pode coordenar', keep: (c: TeamCandidate) => c.canCoordinate },
}

type Mark = { icon: string; label: string; has: (c: TeamCandidate) => boolean }

/** O que é comum a muita gente vira ícone; a legenda, que abre e fecha, diz o que é cada um. */
const MARKS: Mark[] = [
  { icon: '✅', label: 'Pode neste dia', has: (c) => c.answered && !c.blocked },
  { icon: '🚫', label: 'Não pode neste dia', has: (c) => c.blocked },
  { icon: '⭐', label: 'Pode coordenar', has: (c) => c.canCoordinate },
  { icon: '🌱', label: 'Não foi escalado no mês', has: (c) => c.otherEvents.length === 0 },
  { icon: '❓', label: 'Não respondeu o formulário', has: (c) => !c.answered },
  { icon: '📝', label: 'Não terminou o cadastro', has: (c) => !c.profileComplete },
]

/** Nome, ícones e, em texto, o que é só daquela pessoa (os dias em que serve, a dupla). */
function CandidateInfo({ person, marks, details }: { person: TeamCandidate; marks: Mark[]; details: string[] }) {
  const times = person.otherEvents.length
  const personMarks = marks.filter((m) => m.has(person))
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
        {personMarks.length > 0 && (
          <span className="candidate-marks">
            {personMarks.map((m) => (
              <span key={m.icon} role="img" aria-label={m.label} title={m.label}>
                {m.icon}
              </span>
            ))}
          </span>
        )}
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
  // Só a exibição: desmarcar um ícone na legenda não tira ninguém da lista.
  const [hiddenIcons, setHiddenIcons] = useState<string[]>([])
  const visibleMarks = MARKS.filter((m) => !hiddenIcons.includes(m.icon))
  // Quem já foi marcado continua à vista: ninguém entra no time escondido por um filtro.
  const shown = candidates.filter((c) => picked.includes(c.id) || active.every((f) => FILTERS[f].keep(c)))

  if (candidates.length === 0) {
    return <p className="sched-muted">Todas as pessoas ativas já estão no time.</p>
  }

  const toggle = (f: CandidateFilter) =>
    setActive((now) => (now.includes(f) ? now.filter((x) => x !== f) : [...now, f]))

  const toggleIcon = (icon: string) =>
    setHiddenIcons((now) => (now.includes(icon) ? now.filter((x) => x !== icon) : [...now, icon]))

  const togglePicked = (id: number) =>
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]))

  return (
    <>
      <div className="candidate-filters" role="group" aria-labelledby="candidate-filters-title">
        <div className="candidate-filters-head">
          <span id="candidate-filters-title" className="candidate-filters-title">
            Filtro: mostrar só quem
          </span>
          <span className="candidate-count" role="status">
            {shown.length} de {candidates.length} {candidates.length === 1 ? 'pessoa' : 'pessoas'}
          </span>
        </div>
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
      </div>
      <details className="candidate-legend">
        <summary>Legenda dos ícones</summary>
        <div className="candidate-legend-items">
          {MARKS.map((m) => (
            <label key={m.icon}>
              <input type="checkbox" checked={!hiddenIcons.includes(m.icon)} onChange={() => toggleIcon(m.icon)} />
              <span aria-hidden="true">{m.icon}</span> {m.label}
            </label>
          ))}
        </div>
      </details>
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
            <CandidateInfo person={c} marks={visibleMarks} details={detailsFor(c)} />
          </button>
        ))}
      {onAdd && (
        <>
          {shown.map((c) => (
            <label key={c.id} className="date-option candidate-option">
              <input type="checkbox" checked={picked.includes(c.id)} onChange={() => togglePicked(c.id)} />
              <CandidateInfo person={c} marks={visibleMarks} details={detailsFor(c)} />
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
                ? 'Adicionar'
                : `Adicionar ${picked.length} ${picked.length === 1 ? 'pessoa' : 'pessoas'}`}
            </button>
          </div>
        </>
      )}
    </>
  )
}

export default CandidateList

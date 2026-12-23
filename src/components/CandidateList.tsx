import { useState } from 'react'
import type { TeamCandidate } from '../api/client'
import SheetOption from './SheetOption'
import './CandidateList.css'

const FILTERS = {
  notScheduled: { label: 'Não foi escalado no mês', keep: (c: TeamCandidate) => c.otherEvents.length === 0 },
  notBlocked: { label: 'Pode neste dia', keep: (c: TeamCandidate) => !c.blocked },
  canCoordinate: { label: 'Pode coordenar', keep: (c: TeamCandidate) => c.canCoordinate },
}

export type CandidateFilter = keyof typeof FILTERS

const FILTER_KEYS = Object.keys(FILTERS) as CandidateFilter[]

type Props = {
  candidates: TeamCandidate[]
  /** Filtros ligados ao abrir. A lista é recriada a cada abertura, e eles voltam ao padrão. */
  defaultFilters: CandidateFilter[]
  hintFor: (person: TeamCandidate) => string
  onPick: (person: TeamCandidate) => void
}

/** Quem pode entrar no time, com filtros que se somam e a contagem de quantos aparecem. */
function CandidateList({ candidates, defaultFilters, hintFor, onPick }: Props) {
  const [active, setActive] = useState(defaultFilters)
  const shown = candidates.filter((c) => active.every((f) => FILTERS[f].keep(c)))

  if (candidates.length === 0) {
    return <p className="sched-muted">Todas as pessoas ativas já estão no time.</p>
  }

  const toggle = (f: CandidateFilter) =>
    setActive((now) => (now.includes(f) ? now.filter((x) => x !== f) : [...now, f]))

  return (
    <>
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
      {shown.map((c) => (
        <SheetOption key={c.id} label={c.name} count={c.otherEvents.length} hint={hintFor(c)} onClick={() => onPick(c)} />
      ))}
    </>
  )
}

export default CandidateList

import './TeamStats.css'

type Props = {
  /** Mínimo de pessoas, vindo do formulário. */
  min: number
  /** Quantas estão no time agora. */
  current: number
  /** Evento encerrado: só os números, sem aviso, porque não há mais o que fazer. */
  finished?: boolean
}

/** Números do time, em uma linha. Abaixo do mínimo, avisa quantas pessoas faltam. */
function TeamStats({ min, current, finished = false }: Props) {
  const missing = finished ? 0 : min - current
  return (
    <p className={missing > 0 ? 'team-stats team-stats-low' : 'team-stats'}>
      Mínimo {min} · Atual {current}
      {missing > 0 && ` · ⚠️ ${missing === 1 ? 'Falta 1 pessoa' : `Faltam ${missing} pessoas`}`}
    </p>
  )
}

export default TeamStats

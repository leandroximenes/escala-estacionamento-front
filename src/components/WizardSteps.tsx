import './WizardSteps.css'

export type WizardProgress = {
  /** Todos responderam o formulário. */
  answered: boolean
  /** O algoritmo está pronto para montar. */
  ready: boolean
  built: boolean
  /** Escala feita fora do app; só vale com built. */
  imported: boolean
}

type Props = {
  current: number // 1 a 4
  /** null = ainda carregando: nenhuma etapa aparece como feita. */
  progress: WizardProgress | null
  onSelect: (step: number) => void
}

/**
 * As 4 etapas de "Gerar escala" como um fluxo. A 3ª se abre nas formas de
 * fazer a escala, com a do mês em destaque: informa qual é, não é uma escolha.
 */
function WizardSteps({ current, progress, onSelect }: Props) {
  const built = !!progress?.built
  const answered = built || !!progress?.answered
  const assembled = built || !!progress?.ready
  // Altura de cada caminho na bifurcação (o meio de cada linha da pilha).
  const paths = [
    { icon: '📥', name: 'Importada', y: 17, active: built && !!progress?.imported },
    { icon: '🤖', name: 'Algoritmo', y: 50, active: !!progress && !(built && progress.imported) },
    { icon: '✍️', name: 'Manual', y: 83, active: false, soon: true },
  ]
  const used = paths.find((p) => p.active)

  const step = (n: number, icon: string, name: string, done: boolean) => (
    <button
      type="button"
      className={`flow-step${done ? ' flow-done' : ''}`}
      aria-current={current === n ? 'step' : undefined}
      aria-label={done ? `${name}, etapa feita` : name}
      onClick={() => onSelect(n)}
    >
      <span className="flow-icon" aria-hidden="true">
        {icon}
      </span>
      <span>{name}</span>
    </button>
  )

  return (
    <nav className="flow" aria-label="Etapas">
      {step(1, '⏳', 'Pendentes', answered)}
      <span className={answered ? 'flow-line flow-line-done' : 'flow-line'} aria-hidden="true" />
      {step(2, '🙋', 'Disponíveis', answered)}
      <Fork paths={paths} done={answered} />
      <button
        type="button"
        className={`flow-paths${assembled ? ' flow-done' : ''}`}
        aria-current={current === 3 ? 'step' : undefined}
        aria-label={`Montagem${used ? `: ${used.name}` : ''}${assembled ? ', etapa feita' : ''}`}
        onClick={() => onSelect(3)}
      >
        {paths.map((p) => (
          <span key={p.name} className={p.active ? 'flow-path flow-path-active' : 'flow-path'}>
            <span aria-hidden="true">{p.icon}</span>
            <span>
              {p.name}
              {p.soon && <small>Em breve</small>}
            </span>
          </span>
        ))}
      </button>
      <Fork paths={paths} done={assembled} join />
      {step(4, '📋', 'Resultado', built)}
    </nav>
  )
}

/** Linhas que abrem (ou, com join, fecham) os caminhos: cheia no do mês, tracejada nos outros. */
function Fork({ paths, done, join }: { paths: { name: string; y: number; active: boolean }[]; done: boolean; join?: boolean }) {
  return (
    <svg className="flow-fork" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {/* O caminho do mês por último, por cima dos outros. */}
      {[...paths]
        .sort((a, b) => Number(a.active) - Number(b.active))
        .map(({ name, y, active }) => (
          <path
            key={name}
            className={active ? (done ? 'flow-fork-active flow-fork-done' : 'flow-fork-active') : undefined}
            d={join ? `M0 ${y} H50 V50 H100` : `M0 50 H50 V${y} H100`}
          />
        ))}
    </svg>
  )
}

export default WizardSteps

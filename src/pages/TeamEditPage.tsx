import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import {
  addToTeam,
  ApiError,
  getEventTeam,
  removeFromTeam,
  replaceInTeam,
  setTeamCoordinator,
  type EventRef,
  type EventTeam,
  type TeamCandidate,
  type TeamPerson,
} from '../api/client'
import BottomSheet from '../components/BottomSheet'
import ConfirmDialog from '../components/ConfirmDialog'
import PageHeader from '../components/PageHeader'
import { brasiliaNow, dayMonth, eventWhen, weekdayDayMonth } from '../components/scheduleFormat'
import TeamStats from '../components/TeamStats'
import Toast from '../components/Toast'
import './MonthsPage.css'
import './TeamEditPage.css'

/** O que o painel mostra. `place`: quem entra já serve em outro evento, e o admin diz se os dois trocam de lugar. */
type Sheet =
  | { kind: 'add' }
  | { kind: 'coordinator' }
  | { kind: 'replace'; out: TeamPerson }
  | { kind: 'place'; out: TeamPerson; person: TeamCandidate }

const ERRORS: Record<string, string> = {
  not_found: 'Evento não encontrado.',
  schedule_not_built: 'A escala deste mês ainda não foi montada.',
  event_finished: 'Esse evento já terminou: o time não muda mais.',
  person_unavailable: 'Só quem está ativo e terminou o cadastro pode entrar num time.',
  already_in_team: 'Essa pessoa já está no time.',
  not_in_team: 'O time mudou enquanto a tela estava aberta. Confira e tente de novo.',
}

const errorText = (err: unknown, fallback: string) => (err instanceof ApiError && ERRORS[err.code]) || fallback

const shortWhen = (e: EventRef) => `${dayMonth(e.arrivesAt.slice(0, 10))} às ${e.arrivesAt.slice(11, 16)}`

/** O que o admin precisa saber antes de escolher a pessoa. */
function candidateHint({ blocked, answered, otherEvents }: TeamCandidate) {
  const now = brasiliaNow()
  const past = otherEvents.filter((e) => e.leavesAt <= now)
  const next = otherEvents.filter((e) => e.leavesAt > now)
  return [
    blocked && 'marcou que não pode',
    !answered && 'não respondeu o formulário',
    past.length > 0 && `já serviu em ${past.map(shortWhen).join(' e ')}`,
    next.length > 0 && `vai servir em ${next.map(shortWhen).join(' e ')}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** /ajustar-escala/:eventId (só admin): muda o time na hora. `?de=pendencias` diz para onde voltar. */
function TeamEditPage() {
  const { eventId } = useParams()
  const id = Number(eventId)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [team, setTeam] = useState<EventTeam | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [removing, setRemoving] = useState<TeamPerson | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const closeNotice = useCallback(() => setNotice(null), [])

  const load = useCallback(
    (signal?: AbortSignal) =>
      getEventTeam(id, signal)
        .then((t) => {
          setTeam(t)
          setLoadError(null)
        })
        .catch((err: unknown) => {
          if (signal?.aborted) return
          if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
          if (err instanceof ApiError) setTeam(null) // sem time para editar: terminou ou não existe
          setLoadError(errorText(err, 'Não foi possível carregar o time. Tente de novo.'))
        }),
    [id, navigate],
  )

  useEffect(() => {
    const ctrl = new AbortController()
    void load(ctrl.signal)
    return () => ctrl.abort()
  }, [load])

  /** Grava e recarrega, também no erro: um 409 quer dizer que o time mudou. */
  async function run(action: () => Promise<void>, done: string) {
    setSheet(null)
    setRemoving(null)
    setBusy(true)
    try {
      await action()
      setNotice({ kind: 'ok', text: done })
    } catch (err) {
      setNotice({ kind: 'error', text: errorText(err, 'Não foi possível salvar. Tente de novo.') })
    }
    await load()
    setBusy(false)
  }

  const replace = (out: TeamPerson, person: TeamCandidate, swapEvent: EventRef | null) =>
    run(
      () => replaceInTeam(id, out.id, person.id, swapEvent?.id ?? null),
      swapEvent
        ? `${person.name} e ${out.name} trocaram de lugar.`
        : `${person.name} entrou no lugar de ${out.name}.`,
    )

  function pick(person: TeamCandidate) {
    if (sheet?.kind === 'add') {
      void run(() => addToTeam(id, person.id), `${person.name} entrou no time.`)
    } else if (sheet?.kind === 'replace') {
      if (person.otherEvents.length > 0) setSheet({ kind: 'place', out: sheet.out, person })
      else void replace(sheet.out, person, null)
    }
  }

  // "Ajustar escala" reabre no mês deste evento.
  const month = team ? `?mes=${team.event.arrivesAt.slice(0, 7)}` : ''
  const backTo = params.get('de') === 'pendencias' ? '/pendencias' : `/ajustar-escala${month}`
  const coordinator = team?.people.find((p) => p.id === team.coordinatorId)

  return (
    <main className="sched team-edit">
      <PageHeader title="Editar time" backTo={backTo} />
      {notice && <Toast kind={notice.kind} text={notice.text} onClose={closeNotice} autoCloseMs={5000} />}
      {loadError && (
        <p className="sched-error" role="alert">
          {loadError}
        </p>
      )}
      {!team && !loadError && <p className="sched-muted">Carregando…</p>}

      {team && (
        <>
          <div className="sched-card team-edit-event">
            <strong>{weekdayDayMonth(team.event.arrivesAt.slice(0, 10))}</strong>
            <span className="sched-item-hint">
              {team.event.name} · {team.event.arrivesAt.slice(11, 16)} às {team.event.leavesAt.slice(11, 16)}
            </span>
            <TeamStats min={team.minVolunteers} current={team.people.length} />
          </div>

          <button type="button" className="button-secondary" disabled={busy} onClick={() => setSheet({ kind: 'add' })}>
            Adicionar pessoa
          </button>

          <section className="sched-section">
            <div className="sched-section-header">
              <h2 className="sched-title">Coordenador</h2>
            </div>
            <div className="sched-item">
              <span className={coordinator ? 'team-edit-name' : 'team-edit-name team-edit-none'}>
                {coordinator?.name ?? 'Sem coordenador'}
              </span>
              <button
                type="button"
                className="button-secondary team-edit-button"
                disabled={busy || team.people.length === 0}
                onClick={() => setSheet({ kind: 'coordinator' })}
              >
                {coordinator ? 'Mudar' : 'Escolher'}
              </button>
            </div>
          </section>

          <section className="sched-section">
            <div className="sched-section-header">
              <h2 className="sched-title">Time ({team.people.length})</h2>
            </div>
            {team.people.length === 0 && <p className="sched-muted">Ninguém escalado.</p>}
            <ul className="sched-list">
              {team.people.map((p) => (
                <li key={p.id} className="sched-item team-edit-person">
                  <span className="team-edit-name">
                    {p.name}
                    {p.id === team.coordinatorId && (
                      <>
                        {' '}
                        <abbr title="Coordenador">(C)</abbr>
                      </>
                    )}
                  </span>
                  <span className="team-edit-actions">
                    <button
                      type="button"
                      className="button-secondary team-edit-button"
                      disabled={busy}
                      aria-label={`Trocar ${p.name}`}
                      onClick={() => setSheet({ kind: 'replace', out: p })}
                    >
                      Trocar
                    </button>
                    <button
                      type="button"
                      className="button-secondary team-edit-button team-edit-remove"
                      disabled={busy}
                      aria-label={`Remover ${p.name}`}
                      onClick={() => setRemoving(p)}
                    >
                      Remover
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Cada mudança já foi gravada: o botão só dá o fim da tarefa e volta. */}
          <div className="team-edit-done">
            <button type="button" className="button-primary" disabled={busy} onClick={() => navigate(backTo)}>
              Concluir
            </button>
          </div>

          <BottomSheet
            open={sheet !== null}
            onClose={() => setSheet(null)}
            label="Editar time"
            title={sheet ? sheetTitle(sheet) : ''}
          >
            {/* A chave recria a lista a cada passo: ela abre sempre do começo. */}
            <div key={sheet?.kind} className="date-list">
              {(sheet?.kind === 'add' || sheet?.kind === 'replace') &&
                team.candidates.map((c) => (
                  <Option key={c.id} label={c.name} count={c.otherEvents.length} hint={candidateHint(c)} onClick={() => pick(c)} />
                ))}
              {(sheet?.kind === 'add' || sheet?.kind === 'replace') && team.candidates.length === 0 && (
                <p className="sched-muted">Todas as pessoas que podem servir já estão no time.</p>
              )}

              {sheet?.kind === 'place' && (
                <>
                  {sheet.person.otherEvents
                    // Quem sai não pode ir para um evento que terminou nem para um em que já serve.
                    .filter((e) => e.leavesAt > brasiliaNow() && !sheet.out.otherEvents.some((o) => o.id === e.id))
                    .map((e) => (
                      <Option
                        key={e.id}
                        label="Trocar os dois de lugar"
                        hint={`${sheet.out.name} vai para ${eventWhen(e)}`}
                        onClick={() => void replace(sheet.out, sheet.person, e)}
                      />
                    ))}
                  <Option
                    label={`Só incluir ${sheet.person.name}`}
                    hint={`Continua também em ${sheet.person.otherEvents.map(shortWhen).join(' e ')}. ${sheet.out.name} sai deste time.`}
                    onClick={() => void replace(sheet.out, sheet.person, null)}
                  />
                </>
              )}

              {sheet?.kind === 'coordinator' && (
                <>
                  {[...team.people]
                    .sort((a, b) => Number(b.canCoordinate) - Number(a.canCoordinate))
                    .map((p) => (
                      <Option
                        key={p.id}
                        label={p.name}
                        hint={p.canCoordinate ? 'pode coordenar' : ''}
                        selected={p.id === team.coordinatorId}
                        onClick={() =>
                          void run(() => setTeamCoordinator(id, p.id), `${p.name} agora coordena o time.`)
                        }
                      />
                    ))}
                  {coordinator && (
                    <Option
                      label="Ninguém"
                      hint="o time fica sem coordenador"
                      onClick={() => void run(() => setTeamCoordinator(id, null), 'O time ficou sem coordenador.')}
                    />
                  )}
                </>
              )}
            </div>
          </BottomSheet>

          <ConfirmDialog
            open={removing !== null}
            title={`Remover ${removing?.name ?? ''}?`}
            message={
              removing
                ? [
                    `${removing.name} sai do time de ${eventWhen(team.event)}.`,
                    ...(removing.id === team.coordinatorId ? ['O time fica sem coordenador.'] : []),
                  ]
                : ''
            }
            confirmLabel="Remover"
            danger
            onConfirm={() =>
              removing && void run(() => removeFromTeam(id, removing.id), `${removing.name} saiu do time.`)
            }
            onCancel={() => setRemoving(null)}
          />
        </>
      )}
    </main>
  )
}

function sheetTitle(sheet: Sheet) {
  switch (sheet.kind) {
    case 'add':
      return 'Quem entra no time?'
    case 'replace':
      return `Quem entra no lugar de ${sheet.out.name}?`
    case 'place':
      return `${sheet.person.name} tem outro evento no mês`
    case 'coordinator':
      return 'Quem coordena?'
  }
}

/** count: quantas vezes a pessoa serve no mês, ao lado do nome; zero não aparece. */
type OptionProps = { label: string; count?: number; hint: string; selected?: boolean; onClick: () => void }

function Option({ label, count = 0, hint, selected, onClick }: OptionProps) {
  return (
    <button type="button" className="date-option team-option" aria-pressed={selected} onClick={onClick}>
      <span>
        {label}
        {count > 0 && (
          <span className="team-option-count" aria-label={`, ${count} no mês`}>
            {' '}
            ({count})
          </span>
        )}
      </span>
      {hint && <span className="team-option-hint">{hint}</span>}
    </button>
  )
}

export default TeamEditPage

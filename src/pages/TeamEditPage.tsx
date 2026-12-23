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
import CandidateList from '../components/CandidateList'
import ConfirmDialog from '../components/ConfirmDialog'
import EventForm from '../components/EventForm'
import PageHeader from '../components/PageHeader'
import { brasiliaNow, dayMonth, eventWhen, weekdayDayMonth } from '../components/scheduleFormat'
import SheetOption from '../components/SheetOption'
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
  person_unavailable: 'Só quem está ativo pode entrar num time.',
  already_in_team: 'Essa pessoa já está no time.',
  not_in_team: 'O time mudou enquanto a tela estava aberta. Confira e tente de novo.',
}

const errorText = (err: unknown, fallback: string) => (err instanceof ApiError && ERRORS[err.code]) || fallback

const shortWhen = (e: EventRef) => `${dayMonth(e.arrivesAt.slice(0, 10))} às ${e.arrivesAt.slice(11, 16)}`

/** O que o admin precisa saber antes de escolher a pessoa. */
function candidateHint({ blocked, answered, profileComplete, companionName, otherEvents }: TeamCandidate) {
  const now = brasiliaNow()
  const past = otherEvents.filter((e) => e.leavesAt <= now)
  const next = otherEvents.filter((e) => e.leavesAt > now)
  return [
    blocked && 'marcou que não pode',
    !answered && 'não respondeu o formulário',
    !profileComplete && 'não terminou o cadastro',
    companionName && `serve junto com ${companionName}`,
    past.length > 0 && `já serviu em ${past.map(shortWhen).join(' e ')}`,
    next.length > 0 && `vai servir em ${next.map(shortWhen).join(' e ')}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** /ajustar-escala/:eventId (só admin): muda o time na hora e edita o evento, um de cada vez. `?de=pendencias` diz para onde voltar. */
function TeamEditPage() {
  const { eventId } = useParams()
  const id = Number(eventId)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [team, setTeam] = useState<EventTeam | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [removing, setRemoving] = useState<TeamPerson | null>(null)
  const [editingEvent, setEditingEvent] = useState(false)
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

  async function eventSaved() {
    await load()
    setEditingEvent(false)
    setNotice({ kind: 'ok', text: 'Evento atualizado.' })
    window.scrollTo(0, 0)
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
  // Quem marcou que não pode vai para o fim, mas o admin ainda pode escolher. O sort
  // mantém a ordem da API dentro de cada grupo.
  const candidates = [...(team?.candidates ?? [])].sort((a, b) => Number(a.blocked) - Number(b.blocked))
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

      {/* Um de cada vez: o time some enquanto o evento é editado, para "Salvar evento" não se confundir com "Concluir". */}
      {team && editingEvent && (
        <section className="sched-section">
          <h2 className="sched-title">Editar evento</h2>
          <EventForm monthId={team.monthId} eventId={id} onSaved={eventSaved} onCancel={() => setEditingEvent(false)} />
        </section>
      )}

      {team && !editingEvent && (
        <>
          {/* Dois níveis: o evento e quem serve nele. O coordenador e os integrantes são partes do time. */}
          <section className="sched-card team-edit-event">
            <h2>{weekdayDayMonth(team.event.arrivesAt.slice(0, 10))}</h2>
            <p className="team-edit-event-name">{team.event.name}</p>
            <p className="sched-muted">
              {team.event.arrivesAt.slice(11, 16)} às {team.event.leavesAt.slice(11, 16)}
            </p>
            <button
              type="button"
              className="button-secondary team-edit-event-button"
              disabled={busy}
              onClick={() => setEditingEvent(true)}
            >
              Editar evento
            </button>
          </section>

          <section className="sched-card team-edit-team">
            <div>
              <h2>Time</h2>
              <TeamStats min={team.minVolunteers} current={team.people.length} />
            </div>
            <button type="button" className="button-secondary" disabled={busy} onClick={() => setSheet({ kind: 'add' })}>
              + Adicionar pessoa
            </button>

            <div className="team-edit-part">
              <h3>Coordenador</h3>
              <div className="team-edit-row">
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
            </div>

            <div className="team-edit-part">
              <h3>Integrantes ({team.people.length})</h3>
              {team.people.length === 0 && <p className="sched-muted">Ninguém escalado.</p>}
              <ul className="team-edit-people">
                {team.people.map((p) => (
                  <li key={p.id} className="team-edit-row">
                    <span className="team-edit-name">
                      {p.name}
                      {p.id === team.coordinatorId && (
                        <>
                          {' '}
                          <abbr title="Coordenador">(C)</abbr>
                        </>
                      )}
                      {p.companionName && (
                        <span className="team-edit-companion">serve junto com {p.companionName}</span>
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
            </div>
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
            tall={sheet !== null && sheet.kind !== 'coordinator'}
          >
            {/* A chave recria a lista a cada passo: ela abre sempre do começo. */}
            <div key={sheet?.kind} className="date-list">
              {(sheet?.kind === 'add' || sheet?.kind === 'replace') && (
                <CandidateList
                  candidates={candidates}
                  // Ao trocar, quem já serve no mês aparece: os dois podem trocar de lugar.
                  defaultFilters={sheet.kind === 'add' ? ['notScheduled', 'notBlocked'] : ['notBlocked']}
                  hintFor={candidateHint}
                  onPick={pick}
                />
              )}

              {sheet?.kind === 'place' && (
                <>
                  {sheet.person.otherEvents
                    // Quem sai não pode ir para um evento que terminou nem para um em que já serve.
                    .filter((e) => e.leavesAt > brasiliaNow() && !sheet.out.otherEvents.some((o) => o.id === e.id))
                    .map((e) => (
                      <SheetOption
                        key={e.id}
                        label="Trocar os dois de lugar"
                        hint={`${sheet.out.name} vai para ${eventWhen(e)}`}
                        onClick={() => void replace(sheet.out, sheet.person, e)}
                      />
                    ))}
                  <SheetOption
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
                      <SheetOption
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
                    <SheetOption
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

export default TeamEditPage

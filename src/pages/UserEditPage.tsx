import { useCallback, useEffect, useId, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import {
  ApiError,
  listUsers,
  updateUserAccess,
  type AccessInput,
  type AdminUser,
  type PreferredTeam,
  type Role,
} from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import BottomSheet from '../components/BottomSheet'
import ConfirmDialog from '../components/ConfirmDialog'
import PageHeader from '../components/PageHeader'
import SheetOption from '../components/SheetOption'
import Switch from '../components/Switch'
import Toast from '../components/Toast'
import './UserEditPage.css'

const nameOf = (u: AdminUser) => u.screenName ?? u.name ?? `Pessoa ${u.id}`

/** Põe na lista o usuário gravado e acerta os pares: o vínculo é sempre dos dois. */
function withSaved(list: AdminUser[], saved: AdminUser) {
  return list.map((u) => {
    if (u.id === saved.id) return saved
    if (u.id === saved.companionId) return { ...u, companionId: saved.id }
    return u.companionId === saved.id ? { ...u, companionId: 0 } : u
  })
}

/**
 * /equipe/:id: papel, acesso ao app, "na escala" (dispensa), "pode coordenar",
 * preferência de time e com quem um usuário serve junto. Cada alteração grava na hora.
 */
function UserEditPage() {
  const { id } = useParams()
  const userId = Number(id)
  const { state } = useAuth()
  const navigate = useNavigate()
  const me = state.status === 'authenticated' ? state.user : null

  const roleId = useId()
  const accessId = useId()
  const accessHintId = useId()
  const coordinateId = useId()
  const coordinateHintId = useId()
  const scheduleId = useId()
  const scheduleHintId = useId()
  const teamId = useId()
  const companionId = useId()
  const companionValueId = useId()

  // undefined = carregando. A lista inteira fica guardada: é dela que se escolhe o par.
  const [users, setUsers] = useState<AdminUser[] | undefined>(undefined)
  const [loadError, setLoadError] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ id: number; kind: 'ok' | 'error'; text: string } | null>(null)
  const [confirming, setConfirming] = useState<'inactive' | 'excused' | null>(null)
  const [picking, setPicking] = useState(false)
  // Estável, para o Toast não reiniciar o tempo de fechar a cada render.
  const closeFeedback = useCallback(() => setFeedback(null), [])

  useEffect(() => {
    const ctrl = new AbortController()
    // Não há GET de um usuário só: a equipe é pequena, então buscamos a lista e achamos o id.
    listUsers(ctrl.signal)
      .then(setUsers)
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) setLoadError(true)
        if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
      })
    return () => ctrl.abort()
  }, [navigate])

  // O admin não edita a si mesmo (não pode tirar o próprio acesso por engano).
  if (me && userId === me.id) return <Navigate to="/equipe" replace />

  // undefined = carregando; null = não encontrado
  const user = users && (users.find((u) => u.id === userId) ?? null)
  const displayName = user ? nameOf(user) : ''
  const companion = user ? users?.find((u) => u.id === user.companionId) : undefined

  // Otimista: muda na tela, grava, e volta ao valor anterior se falhar.
  const save = async (input: AccessInput) => {
    if (!user || !users) return
    const previous = users
    setFeedback(null)
    setSaving(true)
    const unlinked = input.status && input.status !== 'active' ? { companionId: 0 } : {}
    setUsers(withSaved(users, { ...user, ...input, ...unlinked }))
    try {
      setUsers(withSaved(users, await updateUserAccess(user.id, input)))
      setFeedback({ id: Date.now(), kind: 'ok', text: 'Salvo.' })
    } catch (err) {
      setUsers(previous)
      const taken = err instanceof ApiError && err.code === 'companion_taken'
      setFeedback({
        id: Date.now(),
        kind: 'error',
        text: taken
          ? 'Essa pessoa já serve junto com outra. Abra a tela de novo para ver a situação atual.'
          : 'Não foi possível salvar. Tente de novo.',
      })
    } finally {
      setSaving(false)
    }
  }

  const toggleAccess = (on: boolean) => {
    if (on) void save({ status: 'active' })
    else setConfirming('inactive')
  }

  // Dispensar é simples de desfazer: só pergunta se for quebrar uma dupla.
  const toggleSchedule = (on: boolean) => {
    if (on) void save({ status: 'active' })
    else if (companion) setConfirming('excused')
    else void save({ status: 'excused' })
  }

  const pickCompanion = (id: number) => {
    setPicking(false)
    if (id !== user?.companionId) void save({ companionId: id })
  }

  return (
    <main className="user-edit">
      <PageHeader title="Editar usuário" backTo="/equipe" />

      {loadError && (
        <p className="user-edit-error" role="alert">
          Não foi possível carregar o usuário. Tente de novo.
        </p>
      )}
      {user === undefined && !loadError && <p className="user-edit-muted">Carregando…</p>}
      {user === null && <p className="user-edit-muted">Usuário não encontrado.</p>}

      {user && (
        <>
          <section className="user-edit-identity">
            <Avatar user={user} size={88} />
            <h1>{displayName}</h1>
            <p className="user-edit-muted">{user.hasLogin ? user.email : 'ainda não entrou'}</p>
          </section>

          <section className="user-edit-card">
            <div className="user-edit-field">
              <label htmlFor={roleId}>Papel</label>
              <select
                id={roleId}
                value={user.role}
                disabled={saving}
                onChange={(e) => void save({ role: e.target.value as Role })}
              >
                <option value="volunteer">Voluntário</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div className="user-edit-field user-edit-field-row">
              <div className="user-edit-field-text">
                <span id={accessId}>Acesso ao app</span>
                <span id={accessHintId} className="user-edit-hint">
                  {user.status === 'inactive' ? 'Inativo: não consegue entrar no app' : 'Ativo: pode entrar no app'}
                </span>
              </div>
              <Switch
                checked={user.status !== 'inactive'}
                onChange={toggleAccess}
                labelledBy={accessId}
                describedBy={accessHintId}
                disabled={saving}
              />
            </div>

            {user.status !== 'inactive' && (
              <div className="user-edit-field user-edit-field-row">
                <div className="user-edit-field-text">
                  <span id={scheduleId}>Na escala</span>
                  <span id={scheduleHintId} className="user-edit-hint">
                    {user.status === 'excused'
                      ? 'Desligado: dispensado, não recebe o formulário e não é escalado'
                      : 'Recebe o formulário e pode ser escalado'}
                  </span>
                </div>
                <Switch
                  checked={user.status === 'active'}
                  onChange={toggleSchedule}
                  labelledBy={scheduleId}
                  describedBy={scheduleHintId}
                  disabled={saving}
                />
              </div>
            )}

            <div className="user-edit-field user-edit-field-row">
              <div className="user-edit-field-text">
                <span id={coordinateId}>Pode coordenar</span>
                <span id={coordinateHintId} className="user-edit-hint">
                  {user.canCoordinate ? 'Pode ser coordenador de um time' : 'Não coordena times'}
                </span>
              </div>
              <Switch
                checked={user.canCoordinate}
                onChange={(on) => void save({ canCoordinate: on })}
                labelledBy={coordinateId}
                describedBy={coordinateHintId}
                disabled={saving}
              />
            </div>

            <div className="user-edit-field">
              <label htmlFor={teamId}>Preferência de time</label>
              <select
                id={teamId}
                value={user.preferredTeam}
                disabled={saving}
                onChange={(e) => void save({ preferredTeam: Number(e.target.value) as PreferredTeam })}
              >
                <option value={0}>Sem preferência</option>
                <option value={1}>1º time</option>
                <option value={2}>2º time</option>
              </select>
            </div>

            {/* Só quem está ativo serve em dupla: desligar a pessoa desfaz o vínculo. */}
            {user.status === 'active' && (
              <div className="user-edit-field">
                <span id={companionId} className="user-edit-label">
                  Serve junto com
                </span>
                <button
                  type="button"
                  className="user-edit-picker"
                  aria-labelledby={`${companionId} ${companionValueId}`}
                  aria-haspopup="dialog"
                  disabled={saving}
                  onClick={() => setPicking(true)}
                >
                  <span id={companionValueId}>{companion ? nameOf(companion) : 'Ninguém'}</span>
                </button>
                {companion && (
                  <span className="user-edit-hint">
                    Ao gerar a escala, os dois ficam no mesmo time ou fora dela. A resposta do formulário vale para os
                    dois.
                  </span>
                )}
              </div>
            )}
          </section>

          {/* Cada mudança já foi gravada: os dois só voltam à Equipe. Por isso "Voltar", e não "Cancelar", que prometeria desfazer. */}
          <div className="user-edit-done">
            <button type="button" className="button-secondary" disabled={saving} onClick={() => navigate('/equipe')}>
              Voltar
            </button>
            <button type="button" className="button-primary" disabled={saving} onClick={() => navigate('/equipe')}>
              Concluir
            </button>
          </div>

          {feedback && (
            <Toast
              // key nova a cada aviso: um "Salvo." seguido de outro recomeça os 3 s.
              key={feedback.id}
              kind={feedback.kind}
              text={feedback.text}
              onClose={closeFeedback}
              // O de sucesso some sozinho; o de erro fica até a pessoa fechar.
              autoCloseMs={feedback.kind === 'ok' ? 3000 : undefined}
            />
          )}

          <BottomSheet
            open={picking}
            onClose={() => setPicking(false)}
            label="Serve junto com"
            title={`Com quem ${displayName} serve junto?`}
          >
            <div className="date-list">
              <SheetOption label="Ninguém" selected={!companion} onClick={() => pickCompanion(0)} />
              {users
                ?.filter((u) => u.id !== user.id && u.status === 'active')
                .map((u) => {
                  // Já tem outro par: precisa ser desfeito antes, na tela dele.
                  const other = u.companionId !== user.id && users.find((o) => o.id === u.companionId)
                  return (
                    <SheetOption
                      key={u.id}
                      label={nameOf(u)}
                      hint={other ? `serve junto com ${nameOf(other)}` : undefined}
                      selected={u.id === companion?.id}
                      disabled={!!other}
                      onClick={() => pickCompanion(u.id)}
                    />
                  )
                })}
            </div>
          </BottomSheet>

          <ConfirmDialog
            open={confirming !== null}
            title={confirming === 'excused' ? `Dispensar ${displayName}?` : `Desativar ${displayName}?`}
            message={[
              confirming === 'excused'
                ? 'A pessoa não recebe o formulário e não é escalada até voltar.'
                : 'A pessoa sai do app agora e não consegue mais entrar até ser reativada.',
              ...(companion
                ? [
                    `O vínculo com ${nameOf(companion)}, que serve junto, será desfeito. Se a pessoa voltar, registre a dupla de novo.`,
                  ]
                : []),
            ]}
            confirmLabel={confirming === 'excused' ? 'Dispensar' : 'Desativar'}
            danger
            onCancel={() => setConfirming(null)}
            onConfirm={() => {
              if (confirming) void save({ status: confirming })
              setConfirming(null)
            }}
          />
        </>
      )}
    </main>
  )
}

export default UserEditPage

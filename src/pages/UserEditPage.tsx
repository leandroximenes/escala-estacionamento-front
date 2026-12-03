import { useCallback, useEffect, useId, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { ApiError, listUsers, updateUserAccess, type AccessInput, type Role, type User } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import ConfirmDialog from '../components/ConfirmDialog'
import PageHeader from '../components/PageHeader'
import Switch from '../components/Switch'
import Toast from '../components/Toast'
import './UserEditPage.css'

/** /equipe/:id: papel, acesso ao app e "pode coordenar" de um usuário. Cada alteração grava na hora. */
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

  // undefined = carregando; null = não encontrado
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [loadError, setLoadError] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ id: number; kind: 'ok' | 'error'; text: string } | null>(null)
  const [confirmDeactivate, setConfirmDeactivate] = useState(false)
  // Estável, para o Toast não reiniciar o tempo de fechar a cada render.
  const closeFeedback = useCallback(() => setFeedback(null), [])

  useEffect(() => {
    const ctrl = new AbortController()
    // Não há GET de um usuário só: a equipe é pequena, então buscamos a lista e achamos o id.
    listUsers(ctrl.signal)
      .then((list) => setUser(list.find((u) => u.id === userId) ?? null))
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) setLoadError(true)
        if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
      })
    return () => ctrl.abort()
  }, [userId, navigate])

  // O admin não edita a si mesmo (não pode tirar o próprio acesso por engano).
  if (me && userId === me.id) return <Navigate to="/equipe" replace />

  const displayName = user ? (user.screenName ?? user.name ?? '') : ''

  // Otimista: muda na tela, grava, e volta ao valor anterior se falhar.
  const save = async (input: AccessInput) => {
    if (!user) return
    const previous = user
    setFeedback(null)
    setSaving(true)
    setUser({ ...user, ...input })
    try {
      setUser(await updateUserAccess(user.id, input))
      setFeedback({ id: Date.now(), kind: 'ok', text: 'Salvo.' })
    } catch {
      setUser(previous)
      setFeedback({ id: Date.now(), kind: 'error', text: 'Não foi possível salvar. Tente de novo.' })
    } finally {
      setSaving(false)
    }
  }

  const toggleAccess = (on: boolean) => {
    if (on) void save({ status: 'active' })
    else setConfirmDeactivate(true)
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
                  {user.status === 'active' ? 'Ativo: pode entrar no app' : 'Inativo: não consegue entrar no app'}
                </span>
              </div>
              <Switch
                checked={user.status === 'active'}
                onChange={toggleAccess}
                labelledBy={accessId}
                describedBy={accessHintId}
                disabled={saving}
              />
            </div>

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
          </section>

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

          <ConfirmDialog
            open={confirmDeactivate}
            title={`Desativar ${displayName}?`}
            message="A pessoa sai do app agora e não consegue mais entrar até ser reativada."
            confirmLabel="Desativar"
            danger
            onCancel={() => setConfirmDeactivate(false)}
            onConfirm={() => {
              setConfirmDeactivate(false)
              void save({ status: 'inactive' })
            }}
          />
        </>
      )}
    </main>
  )
}

export default UserEditPage

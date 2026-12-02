import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError, listUsers, updateUserAccess, type AccessInput, type User } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import './AdminPage.css'

const ROLE_LABEL = { volunteer: 'Voluntário', admin: 'Admin' } as const
const STATUS_LABEL = { active: 'Ativo', inactive: 'Inativo' } as const

/** +5561999998888 → https://wa.me/5561999998888 (abre o app ou o WhatsApp Web). */
const whatsappLink = (number: string) => `https://wa.me/${number.replace(/\D/g, '')}`

function AdminPage() {
  const { state } = useAuth()
  const navigate = useNavigate()
  const me = state.status === 'authenticated' ? state.user : null

  const [users, setUsers] = useState<User[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    listUsers(ctrl.signal)
      .then(setUsers)
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) setLoadError(true)
        if (err instanceof ApiError && err.status === 403) navigate('/', { replace: true })
      })
    return () => ctrl.abort()
  }, [navigate])

  const replace = (u: User) => setUsers((list) => list?.map((x) => (x.id === u.id ? u : x)) ?? null)

  // Atualização otimista: a linha muda na hora e volta ao valor anterior se falhar.
  const change = async (user: User, input: AccessInput) => {
    if (input.status === 'inactive' && !confirm(`Desativar ${user.screenName ?? user.name}? A pessoa não conseguirá mais entrar no app.`)) {
      return
    }
    setSaveError(null)
    replace({ ...user, ...input })
    try {
      replace(await updateUserAccess(user.id, input))
    } catch {
      replace(user)
      setSaveError(`Não foi possível alterar ${user.screenName ?? user.name}. Tente de novo.`)
    }
  }

  return (
    <main className="admin">
      <header className="admin-header">
        <button type="button" className="button-link" onClick={() => navigate('/')}>
          ‹ Voltar
        </button>
        <h1>Equipe</h1>
      </header>

      {saveError && (
        <p className="admin-error" role="alert">
          {saveError}
        </p>
      )}

      {loadError && (
        <p className="admin-error" role="alert">
          Não foi possível carregar a equipe. Tente de novo.
        </p>
      )}
      {!users && !loadError && <p className="admin-loading">Carregando…</p>}

      {users && (
        <ul className="admin-list">
          {users.map((u) => {
            const isMe = u.id === me?.id
            return (
              <li key={u.id} className={`admin-user${u.status === 'inactive' ? ' admin-user-inactive' : ''}`}>
                <div className="admin-user-info">
                  <Avatar user={u} size={44} />
                  <div className="admin-user-text">
                    <span className="admin-user-name">
                      {u.screenName ?? u.name}
                      {isMe && <span className="admin-you"> (você)</span>}
                    </span>
                    <span className="admin-user-email">{u.email}</span>
                  </div>
                </div>

                <div className="admin-actions">
                  {isMe ? (
                    <>
                      <span className="pill pill-static">{ROLE_LABEL[u.role]}</span>
                      <span className="pill pill-static">{STATUS_LABEL[u.status]}</span>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={`pill${u.role === 'admin' ? ' pill-on' : ''}`}
                        onClick={() => void change(u, { role: u.role === 'admin' ? 'volunteer' : 'admin' })}
                        aria-label={`Papel: ${ROLE_LABEL[u.role]}. Tocar para trocar.`}
                      >
                        {ROLE_LABEL[u.role]}
                      </button>
                      <button
                        type="button"
                        className={`pill${u.status === 'inactive' ? ' pill-off' : ''}`}
                        onClick={() => void change(u, { status: u.status === 'active' ? 'inactive' : 'active' })}
                        aria-label={`Situação: ${STATUS_LABEL[u.status]}. Tocar para trocar.`}
                      >
                        {STATUS_LABEL[u.status]}
                      </button>
                      {u.whatsapp && (
                        <a
                          className="pill pill-whatsapp"
                          href={whatsappLink(u.whatsapp)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Mandar mensagem no WhatsApp para ${u.screenName ?? u.name}`}
                        >
                          WhatsApp
                        </a>
                      )}
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}

export default AdminPage

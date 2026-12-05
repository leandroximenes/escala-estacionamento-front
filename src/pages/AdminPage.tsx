import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, listUsers, type Status, type User } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import PageHeader from '../components/PageHeader'
import { whatsappLink } from '../components/whatsapp'
import './AdminPage.css'

const STATUS_LABEL: Record<Status, string> = { active: 'Ativo', excused: 'Dispensado', inactive: 'Inativo' }

function AdminPage() {
  const { state } = useAuth()
  const navigate = useNavigate()
  const me = state.status === 'authenticated' ? state.user : null

  const [users, setUsers] = useState<User[] | null>(null)
  const [loadError, setLoadError] = useState(false)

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

  return (
    <main className="admin">
      <PageHeader title="Equipe" backTo="/" />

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
            const name = u.screenName ?? u.name ?? ''
            return (
              <li key={u.id} className="admin-user">
                <span
                  className={`admin-status admin-status-${u.status}`}
                  role="img"
                  aria-label={STATUS_LABEL[u.status]}
                  title={STATUS_LABEL[u.status]}
                />
                <Avatar user={u} size={44} />
                <div className="admin-user-text">
                  <span className="admin-user-name">
                    {name}
                    {isMe && <span className="admin-you"> (você)</span>}
                  </span>
                  {!u.hasLogin && <span className="admin-user-note">ainda não entrou</span>}
                </div>

                {!isMe && (
                  <Link className="icon-button" to={`/equipe/${u.id}`} aria-label={`Editar ${name}`}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
                    </svg>
                  </Link>
                )}
                {!isMe && u.whatsapp && (
                  <a
                    className="icon-button icon-button-whatsapp"
                    href={whatsappLink(u.whatsapp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Mandar mensagem no WhatsApp para ${name}`}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.8L4 20z" />
                      <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2L9 9.5z" />
                    </svg>
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}

export default AdminPage

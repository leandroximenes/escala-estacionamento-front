import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './AuthContext'

export const PROFILE_PATH = '/cadastro'

// Guarda das rotas (exceto /status, que fica fora dela):
// - cadastro incompleto: qualquer rota leva ao /cadastro;
// - /cadastro só para quem está logado e ainda não completou o cadastro.
function AuthGate() {
  const { state } = useAuth()
  const { pathname } = useLocation()
  const onProfilePage = pathname === PROFILE_PATH

  if (state.status === 'loading') {
    return (
      <main className="app-loading" aria-busy="true">
        <p>Carregando…</p>
      </main>
    )
  }

  const needsProfile = state.status === 'authenticated' && !state.user.profileComplete
  if (needsProfile && !onProfilePage) return <Navigate to={PROFILE_PATH} replace />
  if (!needsProfile && onProfilePage) return <Navigate to="/" replace />

  return <Outlet />
}

export default AuthGate

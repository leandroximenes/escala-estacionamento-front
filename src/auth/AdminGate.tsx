import { Navigate, Outlet } from 'react-router'
import { useAuth } from './AuthContext'

// Guarda das telas de administração. Fica dentro do AuthGate (que já exige
// login e cadastro completo). É só conforto de navegação: quem protege os
// dados é o backend, que responde 403 para quem não é admin.
function AdminGate() {
  const { state } = useAuth()
  if (state.status !== 'authenticated' || state.user.role !== 'admin') {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

export default AdminGate

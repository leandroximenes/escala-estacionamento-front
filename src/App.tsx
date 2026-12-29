import { BrowserRouter, Route, Routes } from 'react-router'
import AdminGate from './auth/AdminGate'
import AuthGate, { PROFILE_PATH } from './auth/AuthGate'
import { AuthProvider } from './auth/AuthProvider'
import { CALLBACK_PATH } from './auth/google'
import AdminPage from './pages/AdminPage'
import AvailabilityFormPage from './pages/AvailabilityFormPage'
import AvailabilityListPage from './pages/AvailabilityListPage'
import EventFormPage from './pages/EventFormPage'
import HomePage from './pages/HomePage'
import LoginCallbackPage from './pages/LoginCallbackPage'
import MonthFormPage from './pages/MonthFormPage'
import MonthPage from './pages/MonthPage'
import MonthSchedulePage from './pages/MonthSchedulePage'
import MonthsPage from './pages/MonthsPage'
import PendingPage from './pages/PendingPage'
import ProfilePage from './pages/ProfilePage'
import RuleFormPage from './pages/RuleFormPage'
import RulesPage from './pages/RulesPage'
import ScheduleWizardPage from './pages/ScheduleWizardPage'
import ScheduleListPage from './pages/ScheduleListPage'
import StatusPage from './pages/StatusPage'
import StyleGuidePage from './pages/StyleGuidePage'
import SwapPage from './pages/SwapPage'
import TeamEditPage from './pages/TeamEditPage'
import UserEditPage from './pages/UserEditPage'
import { ThemeProvider } from './theme/ThemeProvider'

// BrowserRouter: URLs limpas (/status). Funciona ao recarregar porque, em
// produção, o `serve -s` devolve o index.html para qualquer rota.
function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <BrowserRouter>
          <Routes>
            {/* Diagnóstico: público, fora da guarda de login/cadastro. */}
            <Route path="/status" element={<StatusPage />} />
            {/* Volta do login com Google: fora da guarda, que ainda não tem sessão. */}
            <Route path={CALLBACK_PATH} element={<LoginCallbackPage />} />

            <Route element={<AuthGate />}>
              <Route path="/" element={<HomePage />} />
              <Route path={PROFILE_PATH} element={<ProfilePage mode="onboarding" />} />
              <Route path="/meus-dados" element={<ProfilePage mode="edit" />} />
              <Route path="/disponibilidade" element={<AvailabilityListPage />} />
              <Route path="/disponibilidade/:monthId" element={<AvailabilityFormPage />} />
              <Route path="/escala-do-mes" element={<MonthSchedulePage />} />
              <Route path="/trocar" element={<SwapPage />} />
              <Route element={<AdminGate />}>
                <Route path="/equipe" element={<AdminPage />} />
                <Route path="/equipe/:id" element={<UserEditPage />} />
                <Route path="/meses" element={<MonthsPage />} />
                <Route path="/meses/novo" element={<MonthFormPage />} />
                <Route path="/meses/:id" element={<MonthPage />} />
                <Route path="/meses/:id/editar" element={<MonthFormPage />} />
                <Route path="/meses/:id/eventos/novo" element={<EventFormPage />} />
                <Route path="/meses/:id/eventos/:eventId" element={<EventFormPage />} />
                <Route path="/ajustar-escala" element={<MonthSchedulePage adjust />} />
                <Route path="/pendencias" element={<PendingPage />} />
                <Route path="/regras" element={<RulesPage />} />
                <Route path="/regras/nova" element={<RuleFormPage />} />
                <Route path="/regras/:id/editar" element={<RuleFormPage />} />
                <Route path="/escala" element={<ScheduleListPage />} />
                <Route path="/escala/:monthId" element={<ScheduleWizardPage />} />
                <Route path="/ajustar-escala/:eventId" element={<TeamEditPage />} />
                <Route path="/guia-de-estilo" element={<StyleGuidePage />} />
              </Route>
              <Route path="*" element={<HomePage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ThemeProvider>
    </AuthProvider>
  )
}

export default App

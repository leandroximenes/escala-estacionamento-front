import { BrowserRouter, Route, Routes } from 'react-router'
import HomePage from './pages/HomePage'
import StatusPage from './pages/StatusPage'

// BrowserRouter: URLs limpas (/status). Funciona ao recarregar porque, em
// produção, o `serve -s` devolve o index.html para qualquer rota.
function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/status" element={<StatusPage />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App

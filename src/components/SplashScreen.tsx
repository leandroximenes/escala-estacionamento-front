import logo from '../assets/logo.svg'
import './SplashScreen.css'

/**
 * Tela de abertura: aparece enquanto o app confere a sessão (GET /api/me)
 * ou conclui o login na volta do Google (com `message`).
 */
function SplashScreen({ message }: { message?: string }) {
  return (
    <main className="splash" aria-busy="true" aria-label="Carregando">
      <img className="splash-logo" src={logo} alt="" width={200} height={200} />
      <h1>Escala Estacionamento</h1>
      <p className="splash-subtitle">{message ?? 'A escala do estacionamento na palma da mão.'}</p>
    </main>
  )
}

export default SplashScreen

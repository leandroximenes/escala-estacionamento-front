import logo from '../assets/logo.svg'
import { useAuth } from '../auth/AuthContext'
import GoogleSignInButton from '../auth/GoogleSignInButton'
import Avatar from '../components/Avatar'
import './HomePage.css'

function HomePage() {
  const { state, signOut } = useAuth()

  return (
    <main className="home">
      <img
        className="home-logo"
        src={logo}
        alt="Alicerce Estacionamento"
        width={240}
        height={240}
      />
      <h1>Escala Estacionamento</h1>
      <p className="home-subtitle">A escala do estacionamento na palma da mão.</p>

      {state.status === 'anonymous' && <GoogleSignInButton />}

      {state.status === 'authenticated' && (
        <section className="home-user" aria-label="Usuário logado">
          <Avatar user={state.user} />
          <p className="home-user-name">{state.user.screenName ?? state.user.name}</p>
          <button type="button" className="button-secondary" onClick={() => void signOut()}>
            Sair
          </button>
        </section>
      )}
    </main>
  )
}

export default HomePage

import logo from '../assets/logo.svg'
import './HomePage.css'

function HomePage() {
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
    </main>
  )
}

export default HomePage

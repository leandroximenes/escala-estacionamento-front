import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { Role } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import GoogleSignInButton from '../auth/GoogleSignInButton'
import Avatar from '../components/Avatar'
import HomeSchedule from '../components/HomeSchedule'
import Logo from '../components/Logo'
import MySwaps from '../components/MySwaps'
import './HomePage.css'

// Itens do menu (☰) da home logada. Um item novo é só mais uma linha aqui;
// `roles` diz quem vê o item (ausente = todos). Uma linha separa os grupos; um
// grupo sem nenhum item visível some junto com a linha.
type MenuItem = { label: string; hint: string; to: string; icon: string; roles?: Role[] }

const MENU: MenuItem[][] = [
  [
    { label: 'Meus dados', hint: 'Nome, nascimento e WhatsApp', to: '/meus-dados', icon: '👤' },
    { label: 'Minha disponibilidade', hint: 'Responder os formulários do mês', to: '/disponibilidade', icon: '🗓️' },
    { label: 'Escala do mês', hint: 'Quem serve em cada dia', to: '/escala-do-mes', icon: '🚗' },
    { label: 'Trocar escala', hint: 'Combinar uma troca com alguém', to: '/trocar', icon: '🔁' },
  ],
  [
    { label: 'Formulários', hint: 'Criar e editar formulários do mês', to: '/meses', icon: '📋', roles: ['admin'] },
    { label: 'Regras da escala', hint: 'Como montar a escala', to: '/regras', icon: '📏', roles: ['admin'] },
    { label: 'Gerar escala', hint: 'Montar a escala do mês com a IA', to: '/escala', icon: '✨', roles: ['admin'] },
    { label: 'Ajustar escala', hint: 'Mudar times já montados', to: '/ajustar-escala', icon: '✏️', roles: ['admin'] },
  ],
  [
    { label: 'Gerenciar equipe', hint: 'Papéis, situação e contato', to: '/equipe', icon: '👥', roles: ['admin'] },
    { label: 'Pendências', hint: 'O que espera por você', to: '/pendencias', icon: '⏳', roles: ['admin'] },
    { label: 'Guia de estilo', hint: 'Temas, cores e componentes', to: '/guia-de-estilo', icon: '🎨', roles: ['admin'] },
  ],
]

function renderMenuItem(item: MenuItem) {
  return (
    <Link key={item.to} to={item.to} className="menu-item">
      <span className="menu-item-icon" aria-hidden="true">
        {item.icon}
      </span>
      <span className="menu-item-text">
        <span className="menu-item-label">{item.label}</span>
        <span className="menu-item-hint">{item.hint}</span>
      </span>
    </Link>
  )
}

function HomePage() {
  const { state, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scheduleVersion, setScheduleVersion] = useState(0)
  const reloadSchedule = () => setScheduleVersion((v) => v + 1)

  // Esc fecha o menu.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const user = state.status === 'authenticated' ? state.user : null
  const menuGroups = user
    ? MENU.map((group) => group.filter((item) => !item.roles || item.roles.includes(user.role))).filter((group) => group.length > 0)
    : []

  return (
    <>
      {user && (
        <header className="topbar">
          <button
            type="button"
            className="topbar-menu-button"
            aria-label="Abrir menu"
            aria-expanded={menuOpen}
            aria-controls="main-menu"
            onClick={() => setMenuOpen(true)}
          >
            <span aria-hidden="true">☰</span>
          </button>
          <Link to="/meus-dados" className="topbar-user" aria-label="Meus dados">
            <span className="topbar-name">{user.screenName ?? user.name}</span>
            <Avatar user={user} size={40} />
          </Link>
        </header>
      )}

      {user ? (
        <main className="home-logged">
          <MySwaps onScheduleChange={reloadSchedule} />
          <HomeSchedule userId={user.id} version={scheduleVersion} />
        </main>
      ) : (
        <main className="home">
          <Logo className="home-logo" size={240} label="Alicerce Estacionamento" />
          <h1>Escala Estacionamento</h1>
          <p className="home-subtitle">A escala do estacionamento na palma da mão.</p>
          <GoogleSignInButton />
          <p className="app-version">Versão {__APP_VERSION__}</p>
        </main>
      )}

      {user && menuOpen && (
        <div className="menu-overlay" onClick={() => setMenuOpen(false)}>
          <nav
            id="main-menu"
            className="menu-drawer"
            aria-label="Menu"
            onClick={(e) => e.stopPropagation()} // toque dentro do painel não fecha
          >
            <div className="menu-drawer-header">
              <span className="menu-drawer-title">Menu</span>
              <button type="button" className="topbar-menu-button" aria-label="Fechar menu" onClick={() => setMenuOpen(false)}>
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            {menuGroups.map((group, i) => (
              <Fragment key={group[0].to}>
                {i > 0 && <hr className="menu-divider" />}
                {group.map(renderMenuItem)}
              </Fragment>
            ))}

            <button type="button" className="button-secondary menu-signout" onClick={() => void signOut()}>
              Sair
            </button>
            <p className="app-version">Versão {__APP_VERSION__}</p>
          </nav>
        </div>
      )}
    </>
  )
}

export default HomePage

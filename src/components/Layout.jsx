import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { Avatar } from './ui'
import Icon from './Icon'

const NAV = [
  { to: '/', label: 'Início', icon: 'home', end: true },
  { to: '/semana', label: 'Semana', icon: 'calendar' },
  { to: '/treinos', label: 'Treinos', icon: 'dumbbell' },
  { to: '/exercicios', label: 'Exercícios', icon: 'list' },
  { to: '/midia', label: 'Mídia', icon: 'image' },
]

export default function Layout() {
  const { profile } = useAuth()
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <img src="/icon.svg" alt="" width="32" height="32" />
          <span>Maria <strong>Fitness</strong></span>
        </Link>
        <nav className="topbar__nav">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="topbar__link">
              {item.label}
            </NavLink>
          ))}
          <NavLink to="/evolucao" className="topbar__link">Evolução</NavLink>
        </nav>
        <Link to="/perfil" className="topbar__profile" aria-label="Perfil">
          <Avatar profile={profile} size={38} />
        </Link>
      </header>

      <main className="main">
        <Outlet />
      </main>

      <nav className="bottom-nav">
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className="bottom-nav__item">
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

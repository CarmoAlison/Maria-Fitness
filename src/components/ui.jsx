import { useState } from 'react'
import Icon from './Icon'

export function Loading({ full = false }) {
  return (
    <div className={full ? 'loading loading--full' : 'loading'}>
      <div className="spinner" aria-label="Carregando" />
    </div>
  )
}

export function EmptyState({ icon = 'list', title, text, children }) {
  return (
    <div className="empty">
      <div className="empty__icon"><Icon name={icon} size={30} /></div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  )
}

export function Avatar({ profile, size = 40 }) {
  const initials = (profile?.nome || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {profile?.foto_url ? <img src={profile.foto_url} alt="" /> : initials}
    </span>
  )
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {children && <div className="page-header__actions">{children}</div>}
    </div>
  )
}

export function PasswordInput(props) {
  const [show, setShow] = useState(false)
  return (
    <div className="password-input">
      <input {...props} type={show ? 'text' : 'password'} />
      <button type="button" className="icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>
        <Icon name={show ? 'eye-off' : 'eye'} size={20} />
      </button>
    </div>
  )
}

export function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
      {hint && <span className="field__hint">{hint}</span>}
    </label>
  )
}

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { formatCpf } from '../lib/cpf'
import { Field } from '../components/ui'

// Mostra só parte do e-mail: ma***@gmail.com
function maskEmail(email) {
  const [user, domain] = email.split('@')
  return `${user.slice(0, 2)}***@${domain}`
}

export default function EsqueciSenha() {
  const { sendPasswordReset } = useAuth()
  const [cpf, setCpf] = useState('')
  const [erro, setErro] = useState('')
  const [enviadoPara, setEnviadoPara] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      const email = await sendPasswordReset(cpf)
      setEnviadoPara(maskEmail(email))
    } catch (err) {
      setErro(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__card">
        <div className="auth__brand">
          <img src="/icon.svg" alt="" width="56" height="56" />
          <h1>Esqueci minha senha</h1>
        </div>
        {enviadoPara ? (
          <div className="form">
            <p>
              Enviamos um link para <strong>{enviadoPara}</strong>. Abra o e-mail e toque no link para criar uma nova senha.
            </p>
            <Link to="/login" className="btn btn--primary btn--block">Voltar para o login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="form">
            <p className="muted">Digite seu CPF. Vamos mandar um link para o e-mail cadastrado.</p>
            <Field label="CPF">
              <input
                inputMode="numeric"
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(e) => setCpf(formatCpf(e.target.value))}
                required
              />
            </Field>
            {erro && <p className="form__error">{erro}</p>}
            <button className="btn btn--primary btn--block btn--lg" disabled={enviando}>
              {enviando ? 'Enviando…' : 'Enviar link'}
            </button>
            <Link to="/login" className="auth__link">Voltar para o login</Link>
          </form>
        )}
      </div>
    </div>
  )
}

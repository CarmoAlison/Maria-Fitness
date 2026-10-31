import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { formatCpf } from '../lib/cpf'
import { Field, PasswordInput } from '../components/ui'

export default function Login() {
  const { signInWithCpf } = useAuth()
  const [cpf, setCpf] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      await signInWithCpf(cpf, senha)
    } catch (err) {
      setErro(err.message)
      setEnviando(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__card">
        <div className="auth__brand">
          <img src="/icon.svg" alt="" width="64" height="64" />
          <h1>Maria <strong>Fitness</strong></h1>
          <p className="muted">Seu treino, do seu jeito.</p>
        </div>
        <form onSubmit={handleSubmit} className="form">
          <Field label="CPF">
            <input
              inputMode="numeric"
              autoComplete="username"
              placeholder="000.000.000-00"
              value={cpf}
              onChange={(e) => setCpf(formatCpf(e.target.value))}
              required
            />
          </Field>
          <Field label="Senha">
            <PasswordInput autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
          </Field>
          {erro && <p className="form__error">{erro}</p>}
          <button className="btn btn--primary btn--block btn--lg" disabled={enviando}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
          <Link to="/esqueci-senha" className="auth__link">Esqueci minha senha</Link>
        </form>
      </div>
    </div>
  )
}

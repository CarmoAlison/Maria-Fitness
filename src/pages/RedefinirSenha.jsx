import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { Field, Loading, PasswordInput } from '../components/ui'

export default function RedefinirSenha() {
  const { session, loading, setRecovery } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setErro('')
    if (senha.length < 6) return setErro('A senha precisa ter pelo menos 6 caracteres.')
    if (senha !== confirma) return setErro('As senhas não conferem.')
    setEnviando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setEnviando(false)
    if (error) return setErro(error.message)
    setRecovery(false)
    toast('Senha alterada!')
    navigate('/', { replace: true })
  }

  if (loading) return <Loading full />

  return (
    <div className="auth">
      <div className="auth__card">
        <div className="auth__brand">
          <img src="/icon.svg" alt="" width="56" height="56" />
          <h1>Nova senha</h1>
        </div>
        {!session ? (
          <div className="form">
            <p>Este link é inválido ou expirou. Peça um novo.</p>
            <Link to="/esqueci-senha" className="btn btn--primary btn--block">Pedir novo link</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="form">
            <Field label="Nova senha">
              <PasswordInput autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
            </Field>
            <Field label="Confirmar nova senha">
              <PasswordInput autoComplete="new-password" value={confirma} onChange={(e) => setConfirma(e.target.value)} required />
            </Field>
            {erro && <p className="form__error">{erro}</p>}
            <button className="btn btn--primary btn--block btn--lg" disabled={enviando}>
              {enviando ? 'Salvando…' : 'Salvar nova senha'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

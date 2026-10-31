import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { createIsolatedClient, supabase } from '../lib/supabase'
import { formatCpf, isValidCpf, onlyDigits } from '../lib/cpf'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import Modal from '../components/Modal'
import Icon from '../components/Icon'
import { Avatar, Field, Loading, PageHeader, PasswordInput } from '../components/ui'

const EMPTY = { nome: '', cpf: '', email: '', senha: '' }

export default function Usuarios() {
  const { profile } = useAuth()
  const toast = useToast()
  const [usuarios, setUsuarios] = useState(null)
  const [form, setForm] = useState(null)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').order('created_at')
    setUsuarios(data ?? [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (profile && !profile.is_admin) return <Navigate to="/perfil" replace />

  async function salvar(e) {
    e.preventDefault()
    setErro('')
    if (!isValidCpf(form.cpf)) return setErro('CPF inválido.')
    if (form.senha.length < 6) return setErro('A senha precisa ter pelo menos 6 caracteres.')
    setEnviando(true)
    try {
      const { data: existente } = await supabase.rpc('email_por_cpf', { p_cpf: onlyDigits(form.cpf) })
      if (existente) throw new Error('Este CPF já está cadastrado.')
      // Cliente separado: cadastra a pessoa sem trocar a sessão de quem está logado
      const { error } = await createIsolatedClient().auth.signUp({
        email: form.email.trim(),
        password: form.senha,
        options: { data: { nome: form.nome.trim(), cpf: onlyDigits(form.cpf) } },
      })
      if (error) throw error
      toast(`${form.nome.split(' ')[0]} foi cadastrado(a)!`)
      setForm(null)
      load()
    } catch (err) {
      setErro(err.message)
    } finally {
      setEnviando(false)
    }
  }

  if (!usuarios) return <Loading />

  return (
    <div className="page">
      <PageHeader title="Usuários" subtitle="Cada pessoa vê só os próprios treinos">
        <button className="btn btn--primary btn--sm" onClick={() => { setErro(''); setForm({ ...EMPTY }) }}>
          <Icon name="plus" size={18} /> Adicionar
        </button>
      </PageHeader>

      <ul className="list">
        {usuarios.map((u) => (
          <li key={u.id} className="list-item">
            <span className="list-item__main">
              <Avatar profile={u} size={40} />
              <span>
                <strong>{u.nome || 'Sem nome'}</strong>
                <small className="muted">{formatCpf(u.cpf ?? '')} · {u.email}</small>
              </span>
            </span>
            {u.is_admin && <span className="badge badge--soft">Admin</span>}
          </li>
        ))}
      </ul>

      {form && (
        <Modal
          title="Adicionar pessoa"
          onClose={() => setForm(null)}
          footer={<button form="form-usuario" className="btn btn--primary" disabled={enviando}>{enviando ? 'Cadastrando…' : 'Cadastrar'}</button>}
        >
          <form id="form-usuario" className="form" onSubmit={salvar}>
            <Field label="Nome">
              <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required autoFocus />
            </Field>
            <Field label="CPF">
              <input inputMode="numeric" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: formatCpf(e.target.value) })} required />
            </Field>
            <Field label="E-mail" hint="Usado para recuperar a senha">
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </Field>
            <Field label="Senha inicial" hint="A pessoa pode trocar depois no perfil">
              <PasswordInput autoComplete="new-password" value={form.senha} onChange={(e) => setForm({ ...form, senha: e.target.value })} required />
            </Field>
            {erro && <p className="form__error">{erro}</p>}
          </form>
        </Modal>
      )}
    </div>
  )
}

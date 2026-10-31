import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatCpf, isValidCpf, onlyDigits } from '../lib/cpf'
import { compressImage } from '../lib/storage'
import { formatDate } from '../lib/dates'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import Icon from '../components/Icon'
import { Avatar, Field, Loading, PasswordInput } from '../components/ui'

function idade(iso) {
  if (!iso) return null
  const [y, m, d] = iso.split('-').map(Number)
  const hoje = new Date()
  let anos = hoje.getFullYear() - y
  if (hoje.getMonth() + 1 < m || (hoje.getMonth() + 1 === m && hoje.getDate() < d)) anos--
  return anos
}

export default function Perfil() {
  const { user, profile, refreshProfile, signOut } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState(null)
  const [peso, setPeso] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [enviandoFoto, setEnviandoFoto] = useState(false)

  useEffect(() => {
    if (profile)
      setForm({
        nome: profile.nome ?? '',
        cpf: formatCpf(profile.cpf ?? ''),
        data_nascimento: profile.data_nascimento ?? '',
        altura_cm: profile.altura_cm ?? '',
        objetivo: profile.objetivo ?? '',
      })
  }, [profile])

  useEffect(() => {
    supabase
      .from('medidas')
      .select('peso, data')
      .not('peso', 'is', null)
      .order('data', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setPeso(data))
  }, [])

  async function trocarFoto(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setEnviandoFoto(true)
    try {
      const img = await compressImage(file, 512, 0.85)
      const path = `${user.id}/avatar-${Date.now()}.jpg`
      const { error } = await supabase.storage.from('avatars').upload(path, img, { contentType: img.type })
      if (error) throw error
      const { data } = supabase.storage.from('avatars').getPublicUrl(path)
      const antiga = profile.foto_url?.split('/avatars/')[1]
      await supabase.from('profiles').update({ foto_url: data.publicUrl }).eq('id', user.id)
      if (antiga) await supabase.storage.from('avatars').remove([antiga])
      await refreshProfile()
      toast('Foto atualizada!')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setEnviandoFoto(false)
    }
  }

  async function salvar(e) {
    e.preventDefault()
    if (form.cpf && !isValidCpf(form.cpf)) return toast('CPF inválido.', 'error')
    setSalvando(true)
    const { error } = await supabase
      .from('profiles')
      .update({
        nome: form.nome.trim(),
        cpf: onlyDigits(form.cpf) || null,
        data_nascimento: form.data_nascimento || null,
        altura_cm: form.altura_cm === '' ? null : Number(form.altura_cm),
        objetivo: form.objetivo.trim() || null,
      })
      .eq('id', user.id)
    setSalvando(false)
    if (error) return toast(error.code === '23505' ? 'Este CPF já está em uso.' : error.message, 'error')
    await refreshProfile()
    toast('Perfil salvo!')
  }

  if (!form) return <Loading />

  const anos = idade(profile.data_nascimento)
  const imc = peso && profile.altura_cm ? peso.peso / (profile.altura_cm / 100) ** 2 : null

  return (
    <div className="page">
      <div className="profile-head">
        <label className="profile-head__avatar">
          <Avatar profile={profile} size={96} />
          <span className="profile-head__camera">{enviandoFoto ? '…' : <Icon name="camera" size={18} />}</span>
          <input type="file" accept="image/*" hidden onChange={trocarFoto} disabled={enviandoFoto} />
        </label>
        <h1>{profile.nome || 'Seu perfil'}</h1>
        {profile.objetivo && <p className="muted">{profile.objetivo}</p>}
      </div>

      <div className="stats">
        <div className="stat">
          <strong>{peso ? `${Number(peso.peso).toLocaleString('pt-BR')}` : '—'}</strong>
          <small>kg</small>
        </div>
        <div className="stat">
          <strong>{profile.altura_cm ? Number(profile.altura_cm).toLocaleString('pt-BR') : '—'}</strong>
          <small>cm</small>
        </div>
        <div className="stat">
          <strong>{imc ? imc.toFixed(1).replace('.', ',') : anos ?? '—'}</strong>
          <small>{imc ? 'IMC' : 'anos'}</small>
        </div>
      </div>
      <Link to="/evolucao" className="shortcut">
        <Icon name="chart" />
        <span>
          <strong>Peso e medidas</strong>
          <small className="muted">{peso ? `Último registro em ${formatDate(peso.data)}` : 'Registre seu peso e medidas'}</small>
        </span>
        <Icon name="chevron-right" size={18} />
      </Link>

      <form className="card form" onSubmit={salvar}>
        <h3 className="card__title">Dados pessoais</h3>
        <Field label="Nome">
          <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
        </Field>
        <Field label="CPF" hint="Usado para entrar no sistema">
          <input inputMode="numeric" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: formatCpf(e.target.value) })} />
        </Field>
        <div className="grid-2">
          <Field label="Nascimento">
            <input type="date" value={form.data_nascimento} onChange={(e) => setForm({ ...form, data_nascimento: e.target.value })} />
          </Field>
          <Field label="Altura (cm)">
            <input type="number" inputMode="decimal" step="0.5" value={form.altura_cm} onChange={(e) => setForm({ ...form, altura_cm: e.target.value })} />
          </Field>
        </div>
        <Field label="Objetivo">
          <input placeholder="Ex.: ganhar massa, definir…" value={form.objetivo} onChange={(e) => setForm({ ...form, objetivo: e.target.value })} />
        </Field>
        <button className="btn btn--primary btn--block" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar dados'}</button>
      </form>

      <TrocarEmail atual={user.email} />
      <TrocarSenha email={user.email} />

      {profile.is_admin && (
        <Link to="/usuarios" className="shortcut">
          <Icon name="users" />
          <span>
            <strong>Usuários</strong>
            <small className="muted">Adicionar pessoas ao sistema</small>
          </span>
          <Icon name="chevron-right" size={18} />
        </Link>
      )}

      <button className="btn btn--danger-ghost btn--block" onClick={signOut}>
        <Icon name="logout" size={18} /> Sair
      </button>
    </div>
  )
}

function TrocarEmail({ atual }) {
  const toast = useToast()
  const [aberto, setAberto] = useState(false)
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function salvar(e) {
    e.preventDefault()
    setEnviando(true)
    const { error } = await supabase.auth.updateUser(
      { email: email.trim() },
      { emailRedirectTo: `${window.location.origin}/perfil` },
    )
    setEnviando(false)
    if (error) return toast(error.message, 'error')
    toast('Enviamos um link de confirmação para o novo e-mail.')
    setAberto(false)
    setEmail('')
  }

  return (
    <div className="card">
      <div className="card__row">
        <Icon name="mail" />
        <div className="grow">
          <h3 className="card__title">E-mail</h3>
          <small className="muted">{atual}</small>
        </div>
        {!aberto && <button className="btn btn--outline btn--sm" onClick={() => setAberto(true)}>Alterar</button>}
      </div>
      {aberto && (
        <form className="form" onSubmit={salvar}>
          <Field label="Novo e-mail" hint="A troca só vale depois que você confirmar pelo link enviado.">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          <div className="row-end">
            <button type="button" className="btn btn--ghost" onClick={() => setAberto(false)}>Cancelar</button>
            <button className="btn btn--primary" disabled={enviando}>{enviando ? 'Enviando…' : 'Confirmar'}</button>
          </div>
        </form>
      )}
    </div>
  )
}

function TrocarSenha({ email }) {
  const toast = useToast()
  const [aberto, setAberto] = useState(false)
  const [form, setForm] = useState({ atual: '', nova: '', confirma: '' })
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function salvar(e) {
    e.preventDefault()
    setErro('')
    if (form.nova.length < 6) return setErro('A nova senha precisa ter pelo menos 6 caracteres.')
    if (form.nova !== form.confirma) return setErro('As senhas não conferem.')
    setEnviando(true)
    const { error: errLogin } = await supabase.auth.signInWithPassword({ email, password: form.atual })
    if (errLogin) {
      setEnviando(false)
      return setErro('Senha atual incorreta.')
    }
    const { error } = await supabase.auth.updateUser({ password: form.nova })
    setEnviando(false)
    if (error) return setErro(error.message)
    toast('Senha alterada!')
    setAberto(false)
    setForm({ atual: '', nova: '', confirma: '' })
  }

  return (
    <div className="card">
      <div className="card__row">
        <Icon name="key" />
        <div className="grow">
          <h3 className="card__title">Senha</h3>
          <small className="muted">••••••••</small>
        </div>
        {!aberto && <button className="btn btn--outline btn--sm" onClick={() => setAberto(true)}>Trocar</button>}
      </div>
      {aberto && (
        <form className="form" onSubmit={salvar}>
          <Field label="Senha atual">
            <PasswordInput autoComplete="current-password" value={form.atual} onChange={(e) => setForm({ ...form, atual: e.target.value })} required />
          </Field>
          <Field label="Nova senha">
            <PasswordInput autoComplete="new-password" value={form.nova} onChange={(e) => setForm({ ...form, nova: e.target.value })} required />
          </Field>
          <Field label="Confirmar nova senha">
            <PasswordInput autoComplete="new-password" value={form.confirma} onChange={(e) => setForm({ ...form, confirma: e.target.value })} required />
          </Field>
          {erro && <p className="form__error">{erro}</p>}
          <div className="row-end">
            <button type="button" className="btn btn--ghost" onClick={() => setAberto(false)}>Cancelar</button>
            <button className="btn btn--primary" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar senha'}</button>
          </div>
        </form>
      )}
    </div>
  )
}

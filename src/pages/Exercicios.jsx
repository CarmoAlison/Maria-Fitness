import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { removeFile, uploadFile, MAX_UPLOAD_MB } from '../lib/storage'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import Modal from '../components/Modal'
import Icon from '../components/Icon'
import ExerciseVideo from '../components/ExerciseVideo'
import { EmptyState, Field, Loading, PageHeader } from '../components/ui'

const EMPTY_FORM = { id: null, nome: '', categoria_id: '', video_url: '', video_path: null }

export default function Exercicios() {
  const { user } = useAuth()
  const toast = useToast()
  const [exercicios, setExercicios] = useState([])
  const [categorias, setCategorias] = useState([])
  const [loading, setLoading] = useState(true)
  const [filtro, setFiltro] = useState('')
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState(null)
  const [arquivo, setArquivo] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [vendo, setVendo] = useState(null)
  const [gerenciarCategorias, setGerenciarCategorias] = useState(false)

  const load = useCallback(async () => {
    const [ex, cat] = await Promise.all([
      supabase.from('exercicios').select('*').order('nome'),
      supabase.from('categorias').select('*').order('nome'),
    ])
    setExercicios(ex.data ?? [])
    setCategorias(cat.data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const catNome = useMemo(() => Object.fromEntries(categorias.map((c) => [c.id, c.nome])), [categorias])

  const lista = exercicios.filter(
    (e) => (!filtro || e.categoria_id === filtro) && e.nome.toLowerCase().includes(busca.toLowerCase()),
  )

  function abrirForm(ex) {
    setArquivo(null)
    setForm(ex ? { ...ex, categoria_id: ex.categoria_id ?? '', video_url: ex.video_url ?? '' } : { ...EMPTY_FORM, categoria_id: filtro })
  }

  async function salvar(e) {
    e.preventDefault()
    setSalvando(true)
    try {
      let video_path = form.video_path
      if (arquivo) {
        video_path = await uploadFile('exercicios', user.id, arquivo)
        if (form.video_path) await removeFile('exercicios', form.video_path)
      }
      const payload = {
        nome: form.nome.trim(),
        categoria_id: form.categoria_id || null,
        video_url: form.video_url.trim() || null,
        video_path,
      }
      const { error } = form.id
        ? await supabase.from('exercicios').update(payload).eq('id', form.id)
        : await supabase.from('exercicios').insert(payload)
      if (error) throw error
      toast(form.id ? 'Exercício atualizado!' : 'Exercício cadastrado!')
      setForm(null)
      load()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSalvando(false)
    }
  }

  async function removerVideoArquivo() {
    await removeFile('exercicios', form.video_path)
    await supabase.from('exercicios').update({ video_path: null }).eq('id', form.id)
    setForm({ ...form, video_path: null })
    load()
  }

  async function excluir(ex) {
    if (!confirm(`Excluir "${ex.nome}"? Ele também sai dos treinos montados.`)) return
    await removeFile('exercicios', ex.video_path)
    const { error } = await supabase.from('exercicios').delete().eq('id', ex.id)
    if (error) return toast(error.message, 'error')
    toast('Exercício excluído.')
    setForm(null)
    load()
  }

  if (loading) return <Loading />

  return (
    <div className="page">
      <PageHeader title="Exercícios" subtitle={`${exercicios.length} cadastrados`}>
        <button className="btn btn--outline btn--sm" onClick={() => setGerenciarCategorias(true)}>
          Categorias
        </button>
        <button className="btn btn--primary btn--sm" onClick={() => abrirForm(null)}>
          <Icon name="plus" size={18} /> Novo
        </button>
      </PageHeader>

      <input className="search" placeholder="Buscar exercício…" value={busca} onChange={(e) => setBusca(e.target.value)} />

      {categorias.length > 0 && (
        <div className="chips">
          <button className={`chip ${!filtro ? 'chip--active' : ''}`} onClick={() => setFiltro('')}>Todos</button>
          {categorias.map((c) => (
            <button key={c.id} className={`chip ${filtro === c.id ? 'chip--active' : ''}`} onClick={() => setFiltro(c.id)}>
              {c.nome}
            </button>
          ))}
        </div>
      )}

      {lista.length === 0 ? (
        <EmptyState
          icon="list"
          title={exercicios.length ? 'Nada encontrado' : 'Nenhum exercício ainda'}
          text={exercicios.length ? 'Tente outra busca ou categoria.' : 'Cadastre seus exercícios para montar os treinos.'}
        >
          {!exercicios.length && (
            <button className="btn btn--primary" onClick={() => abrirForm(null)}>Cadastrar exercício</button>
          )}
        </EmptyState>
      ) : (
        <ul className="list">
          {lista.map((ex) => (
            <li key={ex.id} className="list-item">
              <button className="list-item__main" onClick={() => setVendo(ex)}>
                <span className="list-item__icon">
                  <Icon name={ex.video_url || ex.video_path ? 'play' : 'dumbbell'} size={20} />
                </span>
                <span>
                  <strong>{ex.nome}</strong>
                  <small className="muted">{catNome[ex.categoria_id] ?? 'Sem categoria'}</small>
                </span>
              </button>
              <button className="icon-btn" onClick={() => abrirForm(ex)} aria-label="Editar">
                <Icon name="edit" size={20} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {vendo && (
        <Modal title={vendo.nome} onClose={() => setVendo(null)}>
          <p className="muted">{catNome[vendo.categoria_id] ?? 'Sem categoria'}</p>
          <ExerciseVideo exercicio={vendo} />
        </Modal>
      )}

      {form && (
        <Modal
          title={form.id ? 'Editar exercício' : 'Novo exercício'}
          onClose={() => setForm(null)}
          footer={
            <>
              {form.id && (
                <button type="button" className="btn btn--danger-ghost" onClick={() => excluir(form)}>
                  <Icon name="trash" size={18} /> Excluir
                </button>
              )}
              <button form="form-exercicio" className="btn btn--primary" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar'}
              </button>
            </>
          }
        >
          <form id="form-exercicio" className="form" onSubmit={salvar}>
            <Field label="Nome">
              <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required autoFocus />
            </Field>
            <Field label="Categoria">
              <CategoriaSelect
                categorias={categorias}
                value={form.categoria_id}
                onChange={(id) => setForm((f) => ({ ...f, categoria_id: id }))}
                onCreated={load}
              />
            </Field>
            <Field label="Link do vídeo" hint="YouTube, Instagram, TikTok…">
              <input
                type="url"
                placeholder="https://"
                value={form.video_url}
                onChange={(e) => setForm({ ...form, video_url: e.target.value })}
              />
            </Field>
            <Field label="Ou envie um vídeo" hint={`Até ${MAX_UPLOAD_MB} MB`}>
              {form.video_path && !arquivo ? (
                <div className="file-row">
                  <Icon name="video" size={18} /> Vídeo enviado
                  <button type="button" className="btn btn--danger-ghost btn--sm" onClick={removerVideoArquivo}>
                    Remover
                  </button>
                </div>
              ) : (
                <input type="file" accept="video/*" onChange={(e) => setArquivo(e.target.files[0] ?? null)} />
              )}
            </Field>
          </form>
        </Modal>
      )}

      {gerenciarCategorias && (
        <CategoriasModal categorias={categorias} onClose={() => setGerenciarCategorias(false)} onChange={load} />
      )}
    </div>
  )
}

function CategoriaSelect({ categorias, value, onChange, onCreated }) {
  const toast = useToast()
  const [nova, setNova] = useState(null)

  async function criar() {
    const nome = nova.trim()
    if (!nome) return setNova(null)
    const { data, error } = await supabase.from('categorias').insert({ nome }).select().single()
    if (error) return toast(error.code === '23505' ? 'Essa categoria já existe.' : error.message, 'error')
    await onCreated()
    onChange(data.id)
    setNova(null)
  }

  if (nova !== null) {
    return (
      <div className="inline-form">
        <input
          placeholder="Nome da categoria"
          value={nova}
          onChange={(e) => setNova(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), criar())}
          autoFocus
        />
        <button type="button" className="btn btn--primary btn--sm" onClick={criar}>Criar</button>
      </div>
    )
  }

  return (
    <div className="inline-form">
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Sem categoria</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>{c.nome}</option>
        ))}
      </select>
      <button type="button" className="btn btn--outline btn--sm" onClick={() => setNova('')}>
        <Icon name="plus" size={16} /> Nova
      </button>
    </div>
  )
}

function CategoriasModal({ categorias, onClose, onChange }) {
  const toast = useToast()
  const [nome, setNome] = useState('')
  const [editando, setEditando] = useState(null)

  async function adicionar(e) {
    e.preventDefault()
    if (!nome.trim()) return
    const { error } = await supabase.from('categorias').insert({ nome: nome.trim() })
    if (error) return toast(error.code === '23505' ? 'Essa categoria já existe.' : error.message, 'error')
    setNome('')
    onChange()
  }

  async function renomear() {
    const { error } = await supabase.from('categorias').update({ nome: editando.nome.trim() }).eq('id', editando.id)
    if (error) return toast(error.message, 'error')
    setEditando(null)
    onChange()
  }

  async function excluir(c) {
    if (!confirm(`Excluir a categoria "${c.nome}"? Os exercícios dela ficam sem categoria.`)) return
    await supabase.from('categorias').delete().eq('id', c.id)
    onChange()
  }

  return (
    <Modal title="Categorias" onClose={onClose}>
      <form className="inline-form" onSubmit={adicionar}>
        <input placeholder="Nova categoria (ex.: Glúteos)" value={nome} onChange={(e) => setNome(e.target.value)} />
        <button className="btn btn--primary btn--sm">Adicionar</button>
      </form>
      {categorias.length === 0 ? (
        <p className="muted">Nenhuma categoria ainda.</p>
      ) : (
        <ul className="list list--compact">
          {categorias.map((c) => (
            <li key={c.id} className="list-item">
              {editando?.id === c.id ? (
                <div className="inline-form" style={{ flex: 1 }}>
                  <input value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} autoFocus />
                  <button className="btn btn--primary btn--sm" onClick={renomear}>Salvar</button>
                </div>
              ) : (
                <>
                  <span className="list-item__main">{c.nome}</span>
                  <button className="icon-btn" onClick={() => setEditando({ ...c })} aria-label="Renomear">
                    <Icon name="edit" size={18} />
                  </button>
                  <button className="icon-btn icon-btn--danger" onClick={() => excluir(c)} aria-label="Excluir">
                    <Icon name="trash" size={18} />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

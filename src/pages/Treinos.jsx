import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { DIAS, weekday } from '../lib/dates'
import { useToast } from '../contexts/ToastContext'
import Modal from '../components/Modal'
import Icon from '../components/Icon'
import { EmptyState, Field, Loading, PageHeader } from '../components/ui'

const EMPTY_ITEM = { id: null, exercicio_id: '', series: 3, repeticoes: '12', carga: '', descanso_seg: 60, observacao: '' }

export function resumoItem(item) {
  const partes = []
  if (item.series) partes.push(`${item.series}x${item.repeticoes || '?'}`)
  else if (item.repeticoes) partes.push(`${item.repeticoes} reps`)
  if (item.carga) partes.push(`${Number(item.carga).toLocaleString('pt-BR')} kg`)
  if (item.descanso_seg) partes.push(`${item.descanso_seg}s descanso`)
  return partes.join(' · ')
}

export default function Treinos() {
  const toast = useToast()
  const hoje = weekday()
  const [dia, setDia] = useState(hoje <= 6 ? hoje : 1)
  const [treinos, setTreinos] = useState([])
  const [exercicios, setExercicios] = useState([])
  const [loading, setLoading] = useState(true)
  const [nomeTreino, setNomeTreino] = useState(null)
  const [item, setItem] = useState(null)

  const load = useCallback(async () => {
    const [t, ex] = await Promise.all([
      supabase.from('treinos').select('*, treino_exercicios(*, exercicios(nome))').order('dia_semana'),
      supabase.from('exercicios').select('id, nome, categorias(nome)').order('nome'),
    ])
    setTreinos(t.data ?? [])
    setExercicios(ex.data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const treino = treinos.find((t) => t.dia_semana === dia)
  const itens = [...(treino?.treino_exercicios ?? [])].sort((a, b) => a.ordem - b.ordem)
  const diaInfo = DIAS.find((d) => d.n === dia)

  async function salvarNome(e) {
    e.preventDefault()
    const nome = nomeTreino.trim()
    if (!nome) return
    const { error } = treino
      ? await supabase.from('treinos').update({ nome }).eq('id', treino.id)
      : await supabase.from('treinos').insert({ dia_semana: dia, nome })
    if (error) return toast(error.message, 'error')
    setNomeTreino(null)
    load()
  }

  async function excluirTreino() {
    if (!confirm(`Transformar ${diaInfo.nome} em dia de descanso? Os exercícios deste dia saem do plano (o histórico continua salvo).`)) return
    await supabase.from('treinos').delete().eq('id', treino.id)
    toast(`${diaInfo.nome} agora é descanso.`)
    load()
  }

  async function salvarItem(e) {
    e.preventDefault()
    const payload = {
      exercicio_id: item.exercicio_id,
      series: item.series === '' ? null : Number(item.series),
      repeticoes: String(item.repeticoes ?? '').trim() || null,
      carga: item.carga === '' || item.carga == null ? null : Number(item.carga),
      descanso_seg: item.descanso_seg === '' ? null : Number(item.descanso_seg),
      observacao: item.observacao?.trim() || null,
    }
    const { error } = item.id
      ? await supabase.from('treino_exercicios').update(payload).eq('id', item.id)
      : await supabase.from('treino_exercicios').insert({ ...payload, treino_id: treino.id, ordem: itens.length })
    if (error) return toast(error.message, 'error')
    setItem(null)
    load()
  }

  async function removerItem(it) {
    if (!confirm(`Tirar "${it.exercicios?.nome}" deste treino?`)) return
    await supabase.from('treino_exercicios').delete().eq('id', it.id)
    setItem(null)
    load()
  }

  async function mover(index, direcao) {
    const alvo = index + direcao
    if (alvo < 0 || alvo >= itens.length) return
    const a = itens[index]
    const b = itens[alvo]
    await Promise.all([
      supabase.from('treino_exercicios').update({ ordem: alvo }).eq('id', a.id),
      supabase.from('treino_exercicios').update({ ordem: index }).eq('id', b.id),
    ])
    load()
  }

  if (loading) return <Loading />

  return (
    <div className="page">
      <PageHeader title="Treinos" subtitle="Monte o plano de cada dia da semana" />

      <div className="day-tabs">
        {DIAS.map((d) => {
          const t = treinos.find((x) => x.dia_semana === d.n)
          return (
            <button key={d.n} className={`day-tab ${dia === d.n ? 'day-tab--active' : ''}`} onClick={() => { setDia(d.n); setNomeTreino(null) }}>
              <span>{d.curto}</span>
              <small>{t ? t.nome : 'Descanso'}</small>
            </button>
          )
        })}
      </div>

      {nomeTreino !== null ? (
        <form className="card form" onSubmit={salvarNome}>
          <Field label={`Treino de ${diaInfo.nome}`}>
            <input placeholder="Ex.: Costas e bíceps" value={nomeTreino} onChange={(e) => setNomeTreino(e.target.value)} autoFocus required />
          </Field>
          <div className="row-end">
            <button type="button" className="btn btn--ghost" onClick={() => setNomeTreino(null)}>Cancelar</button>
            <button className="btn btn--primary">Salvar</button>
          </div>
        </form>
      ) : !treino ? (
        <EmptyState icon="calendar" title={`${diaInfo.nome}: descanso`} text="Nenhum treino montado para este dia.">
          <button className="btn btn--primary" onClick={() => setNomeTreino('')}>
            <Icon name="plus" size={18} /> Montar treino
          </button>
        </EmptyState>
      ) : (
        <>
          <div className="card treino-head">
            <div>
              <small className="muted">{diaInfo.nome}</small>
              <h2>{treino.nome}</h2>
            </div>
            <div className="treino-head__actions">
              <button className="icon-btn" onClick={() => setNomeTreino(treino.nome)} aria-label="Renomear treino">
                <Icon name="edit" size={20} />
              </button>
              <button className="icon-btn icon-btn--danger" onClick={excluirTreino} aria-label="Excluir treino">
                <Icon name="trash" size={20} />
              </button>
            </div>
          </div>

          {itens.length === 0 ? (
            <p className="muted center">Adicione os exercícios deste treino.</p>
          ) : (
            <ol className="list">
              {itens.map((it, i) => (
                <li key={it.id} className="list-item">
                  <div className="reorder">
                    <button className="icon-btn icon-btn--sm" onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir">
                      <Icon name="chevron-up" size={16} />
                    </button>
                    <button className="icon-btn icon-btn--sm" onClick={() => mover(i, 1)} disabled={i === itens.length - 1} aria-label="Descer">
                      <Icon name="chevron-down" size={16} />
                    </button>
                  </div>
                  <button className="list-item__main" onClick={() => setItem({ ...it, carga: it.carga ?? '', series: it.series ?? '', descanso_seg: it.descanso_seg ?? '', repeticoes: it.repeticoes ?? '', observacao: it.observacao ?? '' })}>
                    <span>
                      <strong>{it.exercicios?.nome}</strong>
                      <small className="muted">{resumoItem(it)}</small>
                      {it.observacao && <small className="note">{it.observacao}</small>}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}

          <button className="btn btn--primary btn--block" onClick={() => setItem({ ...EMPTY_ITEM })}>
            <Icon name="plus" size={18} /> Adicionar exercício
          </button>
        </>
      )}

      {item && (
        <Modal
          title={item.id ? 'Editar exercício do treino' : 'Adicionar exercício'}
          onClose={() => setItem(null)}
          footer={
            <>
              {item.id && (
                <button type="button" className="btn btn--danger-ghost" onClick={() => removerItem(item)}>
                  <Icon name="trash" size={18} /> Remover
                </button>
              )}
              <button form="form-item" className="btn btn--primary">Salvar</button>
            </>
          }
        >
          {exercicios.length === 0 ? (
            <EmptyState icon="list" title="Nenhum exercício cadastrado" text="Cadastre exercícios primeiro.">
              <Link to="/exercicios" className="btn btn--primary">Ir para exercícios</Link>
            </EmptyState>
          ) : (
            <form id="form-item" className="form" onSubmit={salvarItem}>
              <Field label="Exercício">
                <select value={item.exercicio_id} onChange={(e) => setItem({ ...item, exercicio_id: e.target.value })} required>
                  <option value="">Selecione…</option>
                  {exercicios.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.nome}{ex.categorias ? ` — ${ex.categorias.nome}` : ''}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid-2">
                <Field label="Séries">
                  <input type="number" inputMode="numeric" min="0" value={item.series} onChange={(e) => setItem({ ...item, series: e.target.value })} />
                </Field>
                <Field label="Repetições">
                  <input placeholder="12 ou 8-12" value={item.repeticoes} onChange={(e) => setItem({ ...item, repeticoes: e.target.value })} />
                </Field>
                <Field label="Carga (kg)">
                  <input type="number" inputMode="decimal" step="0.5" min="0" value={item.carga} onChange={(e) => setItem({ ...item, carga: e.target.value })} />
                </Field>
                <Field label="Descanso (seg)">
                  <input type="number" inputMode="numeric" min="0" step="5" value={item.descanso_seg} onChange={(e) => setItem({ ...item, descanso_seg: e.target.value })} />
                </Field>
              </div>
              <Field label="Observação">
                <textarea rows="2" placeholder="Ex.: drop set na última série" value={item.observacao} onChange={(e) => setItem({ ...item, observacao: e.target.value })} />
              </Field>
            </form>
          )}
        </Modal>
      )}
    </div>
  )
}

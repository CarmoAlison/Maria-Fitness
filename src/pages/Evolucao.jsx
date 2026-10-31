import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatDate, today } from '../lib/dates'
import { useToast } from '../contexts/ToastContext'
import LineChart from '../components/LineChart'
import Modal from '../components/Modal'
import Icon from '../components/Icon'
import { EmptyState, Field, Loading, PageHeader } from '../components/ui'

const METRICAS = [
  { key: 'peso', label: 'Peso', unit: 'kg' },
  { key: 'cintura', label: 'Cintura', unit: 'cm' },
  { key: 'quadril', label: 'Quadril', unit: 'cm' },
  { key: 'braco', label: 'Braço', unit: 'cm' },
  { key: 'coxa', label: 'Coxa', unit: 'cm' },
]

const fmt = (v) => Number(v).toLocaleString('pt-BR')

export default function Evolucao() {
  const [aba, setAba] = useState('cargas')
  return (
    <div className="page">
      <PageHeader title="Evolução" subtitle="Acompanhe seu progresso" />
      <div className="segmented">
        <button className={aba === 'cargas' ? 'active' : ''} onClick={() => setAba('cargas')}>Cargas</button>
        <button className={aba === 'corpo' ? 'active' : ''} onClick={() => setAba('corpo')}>Peso e medidas</button>
      </div>
      {aba === 'cargas' ? <Cargas /> : <Corpo />}
    </div>
  )
}

function Cargas() {
  const [registros, setRegistros] = useState(null)
  const [exercicioId, setExercicioId] = useState('')

  useEffect(() => {
    supabase
      .from('sessao_exercicios')
      .select('exercicio_id, nome, carga_usada, sessoes!inner(data)')
      .not('carga_usada', 'is', null)
      .not('exercicio_id', 'is', null)
      .then(({ data }) => setRegistros(data ?? []))
  }, [])

  const exercicios = useMemo(() => {
    const map = new Map()
    for (const r of registros ?? []) map.set(r.exercicio_id, r.nome)
    return [...map.entries()].map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome))
  }, [registros])

  useEffect(() => {
    if (!exercicioId && exercicios.length) setExercicioId(exercicios[0].id)
  }, [exercicios, exercicioId])

  if (!registros) return <Loading />
  if (!exercicios.length) {
    return (
      <EmptyState
        icon="chart"
        title="Sem cargas registradas"
        text="Quando você anotar a carga usada na tela da semana, a evolução aparece aqui."
      />
    )
  }

  // Maior carga por dia
  const porDia = new Map()
  for (const r of registros.filter((r) => r.exercicio_id === exercicioId)) {
    const d = r.sessoes.data
    porDia.set(d, Math.max(porDia.get(d) ?? 0, Number(r.carga_usada)))
  }
  const pontos = [...porDia.entries()].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date))
  const recorde = Math.max(...pontos.map((p) => p.value))
  const diff = pontos.length > 1 ? pontos[pontos.length - 1].value - pontos[0].value : 0

  return (
    <>
      <select className="select-lg" value={exercicioId} onChange={(e) => setExercicioId(e.target.value)}>
        {exercicios.map((e) => (
          <option key={e.id} value={e.id}>{e.nome}</option>
        ))}
      </select>
      <div className="stats stats--2">
        <div className="stat">
          <Icon name="flame" />
          <strong>{fmt(recorde)} kg</strong>
          <small>recorde</small>
        </div>
        <div className="stat">
          <Icon name="chart" />
          <strong>{diff >= 0 ? '+' : ''}{fmt(diff)} kg</strong>
          <small>desde o início</small>
        </div>
      </div>
      <div className="card">
        <LineChart key={exercicioId} points={pontos} unit="kg" />
      </div>
      <ul className="list list--compact">
        {[...pontos].reverse().slice(0, 10).map((p) => (
          <li key={p.date} className="list-item">
            <span className="list-item__main">{formatDate(p.date)}</span>
            <strong>{fmt(p.value)} kg</strong>
          </li>
        ))}
      </ul>
    </>
  )
}

function Corpo() {
  const toast = useToast()
  const [medidas, setMedidas] = useState(null)
  const [metrica, setMetrica] = useState('peso')
  const [form, setForm] = useState(null)

  const load = useCallback(async () => {
    const { data } = await supabase.from('medidas').select('*').order('data')
    setMedidas(data ?? [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function novo() {
    const ultima = medidas[medidas.length - 1] ?? {}
    setForm({
      id: null,
      data: today(),
      ...Object.fromEntries(METRICAS.map((m) => [m.key, ultima[m.key] ?? ''])),
    })
  }

  async function salvar(e) {
    e.preventDefault()
    const payload = { data: form.data }
    for (const m of METRICAS) payload[m.key] = form[m.key] === '' || form[m.key] == null ? null : Number(form[m.key])
    const { error } = form.id
      ? await supabase.from('medidas').update(payload).eq('id', form.id)
      : await supabase.from('medidas').insert(payload)
    if (error) return toast(error.message, 'error')
    toast('Medidas salvas!')
    setForm(null)
    load()
  }

  async function excluir() {
    if (!confirm('Excluir este registro?')) return
    await supabase.from('medidas').delete().eq('id', form.id)
    setForm(null)
    load()
  }

  if (!medidas) return <Loading />

  const info = METRICAS.find((m) => m.key === metrica)
  const pontos = medidas.filter((m) => m[metrica] != null).map((m) => ({ date: m.data, value: Number(m[metrica]) }))

  return (
    <>
      <button className="btn btn--primary btn--block" onClick={novo}>
        <Icon name="plus" size={18} /> Registrar medidas
      </button>
      <div className="chips">
        {METRICAS.map((m) => (
          <button key={m.key} className={`chip ${metrica === m.key ? 'chip--active' : ''}`} onClick={() => setMetrica(m.key)}>
            {m.label}
          </button>
        ))}
      </div>
      {pontos.length === 0 ? (
        <EmptyState icon="chart" title={`Sem registros de ${info.label.toLowerCase()}`} text="Registre suas medidas para ver o gráfico." />
      ) : (
        <div className="card">
          <LineChart key={metrica} points={pontos} unit={info.unit} />
        </div>
      )}
      {medidas.length > 0 && (
        <>
          <h3 className="section-title">Histórico</h3>
          <ul className="list list--compact">
            {[...medidas].reverse().map((m) => (
              <li key={m.id} className="list-item">
                <button className="list-item__main" onClick={() => setForm({ ...m, ...Object.fromEntries(METRICAS.map((x) => [x.key, m[x.key] ?? ''])) })}>
                  <span>
                    <strong>{formatDate(m.data)}</strong>
                    <small className="muted">
                      {METRICAS.filter((x) => m[x.key] != null).map((x) => `${x.label} ${fmt(m[x.key])}${x.unit}`).join(' · ')}
                    </small>
                  </span>
                </button>
                <Icon name="chevron-right" size={18} className="muted" />
              </li>
            ))}
          </ul>
        </>
      )}

      {form && (
        <Modal
          title={form.id ? 'Editar medidas' : 'Registrar medidas'}
          onClose={() => setForm(null)}
          footer={
            <>
              {form.id && (
                <button type="button" className="btn btn--danger-ghost" onClick={excluir}>
                  <Icon name="trash" size={18} /> Excluir
                </button>
              )}
              <button form="form-medidas" className="btn btn--primary">Salvar</button>
            </>
          }
        >
          <form id="form-medidas" className="form" onSubmit={salvar}>
            <Field label="Data">
              <input type="date" value={form.data} max={today()} onChange={(e) => setForm({ ...form, data: e.target.value })} required />
            </Field>
            <div className="grid-2">
              {METRICAS.map((m) => (
                <Field key={m.key} label={`${m.label} (${m.unit})`}>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="0"
                    value={form[m.key]}
                    onChange={(e) => setForm({ ...form, [m.key]: e.target.value })}
                  />
                </Field>
              ))}
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}

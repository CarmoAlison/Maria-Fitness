import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { DIAS, addDays, formatDate, today, weekStart, weekday } from '../lib/dates'
import { useAuth } from '../contexts/AuthContext'
import Icon from '../components/Icon'
import { Loading } from '../components/ui'

function saudacao() {
  const h = new Date().getHours()
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

// Semanas seguidas (até a atual ou a anterior) com pelo menos um treino concluído
function calcularSequencia(semanasFeitas) {
  const set = new Set(semanasFeitas)
  let semana = weekStart()
  if (!set.has(semana)) semana = addDays(semana, -7)
  let total = 0
  while (set.has(semana)) {
    total++
    semana = addDays(semana, -7)
  }
  return total
}

export default function Inicio() {
  const { profile } = useAuth()
  const [dados, setDados] = useState(null)

  useEffect(() => {
    const semana = weekStart()
    const inicioMes = today().slice(0, 8) + '01'
    Promise.all([
      supabase.from('treinos').select('dia_semana, nome, treino_exercicios(count)'),
      supabase.from('sessoes').select('dia_semana, concluido, sessao_exercicios(concluido)').eq('semana_inicio', semana),
      supabase.from('sessoes').select('semana_inicio, data').eq('concluido', true).gte('data', addDays(today(), -400)),
      supabase.from('medidas').select('peso, data').not('peso', 'is', null).order('data', { ascending: false }).limit(2),
    ]).then(([treinos, semanaAtual, feitas, pesos]) => {
      const concluidas = feitas.data ?? []
      setDados({
        treinos: treinos.data ?? [],
        sessoes: semanaAtual.data ?? [],
        sequencia: calcularSequencia(concluidas.map((s) => s.semana_inicio)),
        noMes: concluidas.filter((s) => s.data >= inicioMes).length,
        pesos: pesos.data ?? [],
      })
    })
  }, [])

  if (!dados) return <Loading />

  const hoje = weekday()
  const treinoHoje = dados.treinos.find((t) => t.dia_semana === hoje)
  const sessaoHoje = dados.sessoes.find((s) => s.dia_semana === hoje)
  const planejados = dados.treinos.length
  const feitosSemana = dados.sessoes.filter((s) => s.concluido).length
  const itensHoje = sessaoHoje?.sessao_exercicios ?? []
  const feitosHoje = itensHoje.filter((i) => i.concluido).length
  const totalHoje = itensHoje.length || treinoHoje?.treino_exercicios?.[0]?.count || 0
  const [pesoAtual, pesoAnterior] = dados.pesos
  const primeiroNome = profile?.nome?.split(' ')[0]

  return (
    <div className="page">
      <div className="hello">
        <p className="muted">{saudacao()}{primeiroNome ? ',' : ''}</p>
        <h1>{primeiroNome || 'Olá'} ✨</h1>
        <p className="muted">{formatDate(today(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </div>

      <Link to="/semana" className={`today-card ${sessaoHoje?.concluido ? 'today-card--done' : ''}`}>
        <small>Treino de hoje</small>
        {hoje === 7 ? (
          <h2>Domingo é dia de descanso 😴</h2>
        ) : treinoHoje ? (
          <>
            <h2>{sessaoHoje?.concluido ? '✓ ' : ''}{treinoHoje.nome}</h2>
            <div className="progress progress--light">
              <div className="progress__bar" style={{ width: `${totalHoje ? (feitosHoje / totalHoje) * 100 : 0}%` }} />
            </div>
            <span className="today-card__cta">
              {sessaoHoje?.concluido ? 'Treino concluído!' : feitosHoje ? `Continuar · ${feitosHoje}/${totalHoje}` : `Começar · ${totalHoje} exercícios`}
              <Icon name="chevron-right" size={18} />
            </span>
          </>
        ) : (
          <>
            <h2>Descanso</h2>
            <span className="today-card__cta">Ver semana <Icon name="chevron-right" size={18} /></span>
          </>
        )}
      </Link>

      <div className="stats">
        <div className="stat">
          <Icon name="calendar" />
          <strong>{feitosSemana}/{planejados}</strong>
          <small>na semana</small>
        </div>
        <div className="stat">
          <Icon name="flame" />
          <strong>{dados.sequencia}</strong>
          <small>{dados.sequencia === 1 ? 'semana seguida' : 'semanas seguidas'}</small>
        </div>
        <div className="stat">
          <Icon name="dumbbell" />
          <strong>{dados.noMes}</strong>
          <small>treinos no mês</small>
        </div>
      </div>

      <div className="card">
        <h3 className="card__title">Semana</h3>
        <div className="week-dots">
          {DIAS.map((d) => {
            const s = dados.sessoes.find((x) => x.dia_semana === d.n)
            const t = dados.treinos.find((x) => x.dia_semana === d.n)
            const estado = s?.concluido ? 'done' : t ? (d.n < hoje ? 'missed' : 'planned') : 'rest'
            return (
              <div key={d.n} className={`week-dot week-dot--${estado} ${d.n === hoje ? 'week-dot--today' : ''}`}>
                <span>{estado === 'done' ? <Icon name="check" size={16} /> : d.curto[0]}</span>
                <small>{d.curto}</small>
              </div>
            )
          })}
        </div>
      </div>

      <div className="shortcuts">
        <Link to="/evolucao" className="shortcut">
          <Icon name="chart" />
          <span>
            <strong>Evolução</strong>
            <small className="muted">
              {pesoAtual
                ? `${Number(pesoAtual.peso).toLocaleString('pt-BR')} kg${pesoAnterior ? ` (${pesoAtual.peso - pesoAnterior.peso >= 0 ? '+' : ''}${(pesoAtual.peso - pesoAnterior.peso).toFixed(1).replace('.', ',')})` : ''}`
                : 'Cargas, peso e medidas'}
            </small>
          </span>
        </Link>
        <Link to="/midia" className="shortcut">
          <Icon name="camera" />
          <span>
            <strong>Mídia</strong>
            <small className="muted">Fotos e vídeos</small>
          </span>
        </Link>
      </div>
    </div>
  )
}

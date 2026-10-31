import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DIAS, addDays, formatDate, formatWeek, weekStart, weekday } from '../lib/dates'
import { atualizarItem, atualizarSessao, garantirSessao, loadPlano, loadSessoesSemana, semanaEditavel } from '../lib/sessoes'
import { useToast } from '../contexts/ToastContext'
import { useRestTimer } from '../contexts/RestTimerContext'
import Modal from '../components/Modal'
import Icon from '../components/Icon'
import ExerciseVideo from '../components/ExerciseVideo'
import { EmptyState, Loading } from '../components/ui'

export default function Semana() {
  const toast = useToast()
  const atual = weekStart()
  const hoje = weekday()
  const [semana, setSemana] = useState(atual)
  const [dia, setDia] = useState(hoje <= 6 ? hoje : 1)
  const [plano, setPlano] = useState([])
  const [sessoes, setSessoes] = useState([])
  const [loading, setLoading] = useState(true)
  const [carregandoDia, setCarregandoDia] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [p, s] = await Promise.all([loadPlano(), loadSessoesSemana(semana)])
      setPlano(p)
      setSessoes(s)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [semana, toast])

  useEffect(() => {
    load()
  }, [load])

  const treino = plano.find((t) => t.dia_semana === dia)
  const sessao = sessoes.find((s) => s.dia_semana === dia)
  const editavel = semanaEditavel(semana)

  // Na semana atual (ou futura), cria/sincroniza a sessão do dia com o plano
  useEffect(() => {
    if (loading || !editavel || !treino) return
    let cancelado = false
    setCarregandoDia(!sessao)
    garantirSessao(semana, treino, sessao)
      .then((nova) => {
        if (cancelado) return
        setSessoes((lista) => [...lista.filter((s) => s.dia_semana !== dia), nova])
      })
      .catch((err) => toast(err.message, 'error'))
      .finally(() => !cancelado && setCarregandoDia(false))
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, semana, dia, treino?.id])

  function patchSessao(id, campos, itens) {
    setSessoes((lista) =>
      lista.map((s) =>
        s.id === id
          ? {
              ...s,
              ...campos,
              sessao_exercicios: itens ?? s.sessao_exercicios,
            }
          : s,
      ),
    )
  }

  async function salvarItens(novosItens, alterados) {
    const todos = novosItens.every((i) => i.concluido)
    const camposSessao =
      todos !== sessao.concluido ? { concluido: todos, concluido_em: todos ? new Date().toISOString() : null } : {}
    patchSessao(sessao.id, camposSessao, novosItens)
    try {
      await Promise.all(alterados.map(({ id, campos }) => atualizarItem(id, campos)))
      if (Object.keys(camposSessao).length) {
        await atualizarSessao(sessao.id, camposSessao)
        if (todos) toast('Treino concluído! 💪')
      }
    } catch (err) {
      toast(err.message, 'error')
      load()
    }
  }

  function alterarItem(item, campos) {
    const novos = sessao.sessao_exercicios.map((i) => (i.id === item.id ? { ...i, ...campos } : i))
    salvarItens(novos, [{ id: item.id, campos }])
  }

  function toggleItem(item) {
    const concluido = !item.concluido
    alterarItem(item, {
      concluido,
      series_feitas: concluido ? item.series ?? item.series_feitas : 0,
      carga_usada: concluido && item.carga_usada == null ? item.carga_planejada : item.carga_usada,
    })
  }

  function marcarSerie(item, n) {
    const feitas = item.series_feitas === n ? n - 1 : n
    const concluido = !!item.series && feitas >= item.series
    alterarItem(item, {
      series_feitas: feitas,
      concluido,
      carga_usada: concluido && item.carga_usada == null ? item.carga_planejada : item.carga_usada,
    })
    return feitas > item.series_feitas && !concluido
  }

  function concluirTreino() {
    const concluir = !sessao.concluido
    const novos = sessao.sessao_exercicios.map((i) => ({
      ...i,
      concluido: concluir,
      series_feitas: concluir ? i.series ?? i.series_feitas : 0,
      carga_usada: concluir && i.carga_usada == null ? i.carga_planejada : i.carga_usada,
    }))
    const alterados = novos
      .filter((n, idx) => n.concluido !== sessao.sessao_exercicios[idx].concluido)
      .map((n) => ({ id: n.id, campos: { concluido: n.concluido, series_feitas: n.series_feitas, carga_usada: n.carga_usada } }))
    if (!concluir && !confirm('Reabrir o treino e desmarcar todos os exercícios?')) return
    salvarItens(novos, alterados)
  }

  const itens = sessao?.sessao_exercicios ?? []
  const feitos = itens.filter((i) => i.concluido).length
  const dataDia = addDays(semana, dia - 1)

  return (
    <div className="page">
      <div className="week-nav">
        <button className="icon-btn" onClick={() => setSemana(addDays(semana, -7))} aria-label="Semana anterior">
          <Icon name="chevron-left" />
        </button>
        <div className="week-nav__label">
          <strong>{semana === atual ? 'Esta semana' : formatWeek(semana)}</strong>
          {semana === atual ? (
            <small className="muted">{formatWeek(semana)}</small>
          ) : (
            <button className="link-btn" onClick={() => { setSemana(atual); setDia(hoje <= 6 ? hoje : 1) }}>Voltar para hoje</button>
          )}
        </div>
        <button className="icon-btn" onClick={() => setSemana(addDays(semana, 7))} aria-label="Próxima semana">
          <Icon name="chevron-right" />
        </button>
      </div>

      <div className="day-tabs">
        {DIAS.map((d) => {
          const s = sessoes.find((x) => x.dia_semana === d.n)
          const t = plano.find((x) => x.dia_semana === d.n)
          const nome = s?.nome_treino ?? (editavel ? t?.nome : null)
          const ehHoje = semana === atual && d.n === hoje
          return (
            <button
              key={d.n}
              className={`day-tab ${dia === d.n ? 'day-tab--active' : ''} ${s?.concluido ? 'day-tab--done' : ''} ${ehHoje ? 'day-tab--today' : ''}`}
              onClick={() => setDia(d.n)}
            >
              <span>{d.curto}</span>
              <small>{s?.concluido ? '✓ Feito' : nome ?? 'Descanso'}</small>
            </button>
          )
        })}
      </div>

      {loading || carregandoDia ? (
        <Loading />
      ) : !sessao ? (
        editavel ? (
          <EmptyState icon="calendar" title="Dia de descanso" text={`Nenhum treino montado para ${DIAS[dia - 1].nome.toLowerCase()}.`}>
            <Link to="/treinos" className="btn btn--primary">Montar treino</Link>
          </EmptyState>
        ) : (
          <EmptyState icon="calendar" title="Sem registro" text="Nenhum treino registrado neste dia." />
        )
      ) : (
        <>
          <div className={`card session-head ${sessao.concluido ? 'session-head--done' : ''}`}>
            <div>
              <small className="muted">{DIAS[dia - 1].nome}, {formatDate(dataDia, { day: '2-digit', month: 'long' })}</small>
              <h2>{sessao.nome_treino}</h2>
              <div className="progress">
                <div className="progress__bar" style={{ width: `${itens.length ? (feitos / itens.length) * 100 : 0}%` }} />
              </div>
              <small className="muted">{feitos} de {itens.length} exercícios</small>
            </div>
            {sessao.concluido && <span className="badge"><Icon name="check" size={16} /> Concluído</span>}
          </div>

          <ul className="session-list">
            {itens.map((item) => (
              <SessionItem key={item.id} item={item} onToggle={toggleItem} onSerie={marcarSerie} onChange={alterarItem} />
            ))}
          </ul>

          {itens.length > 0 && (
            <button className={`btn btn--block btn--lg ${sessao.concluido ? 'btn--outline' : 'btn--primary'}`} onClick={concluirTreino}>
              {sessao.concluido ? 'Reabrir treino' : (<><Icon name="check" /> Concluir treino</>)}
            </button>
          )}
        </>
      )}
    </div>
  )
}

function SessionItem({ item, onToggle, onSerie, onChange }) {
  const timer = useRestTimer()
  const [carga, setCarga] = useState(item.carga_usada ?? '')
  const [video, setVideo] = useState(false)

  useEffect(() => {
    setCarga(item.carga_usada ?? '')
  }, [item.carga_usada])

  function salvarCarga() {
    const valor = carga === '' ? null : Number(carga)
    if (valor !== (item.carga_usada == null ? null : Number(item.carga_usada))) onChange(item, { carga_usada: valor })
  }

  function serie(n) {
    const iniciouDescanso = onSerie(item, n)
    if (iniciouDescanso && item.descanso_seg) timer.start(item.descanso_seg, `Descanso · ${item.nome}`)
  }

  const temVideo = item.exercicios?.video_url || item.exercicios?.video_path

  return (
    <li className={`session-item ${item.concluido ? 'session-item--done' : ''}`}>
      <div className="session-item__top">
        <button className={`check ${item.concluido ? 'check--on' : ''}`} onClick={() => onToggle(item)} aria-label={item.concluido ? 'Desmarcar' : 'Marcar como feito'}>
          <Icon name="check" size={18} />
        </button>
        <div className="session-item__info">
          <strong>{item.nome}</strong>
          <small className="muted">
            {[item.series && `${item.series} séries`, item.repeticoes && `${item.repeticoes} reps`, item.carga_planejada != null && `${Number(item.carga_planejada).toLocaleString('pt-BR')} kg planejado`]
              .filter(Boolean)
              .join(' · ')}
          </small>
          {item.observacao && <small className="note">{item.observacao}</small>}
        </div>
        {temVideo && (
          <button className="icon-btn" onClick={() => setVideo(true)} aria-label="Ver vídeo">
            <Icon name="play" size={20} />
          </button>
        )}
      </div>

      <div className="session-item__controls">
        {item.series > 0 && (
          <div className="series" aria-label="Séries feitas">
            {Array.from({ length: item.series }, (_, i) => (
              <button key={i} className={`serie ${i < item.series_feitas ? 'serie--on' : ''}`} onClick={() => serie(i + 1)}>
                {i + 1}
              </button>
            ))}
          </div>
        )}
        <label className="carga">
          <input
            type="number"
            inputMode="decimal"
            step="0.5"
            min="0"
            placeholder={item.carga_planejada ?? '—'}
            value={carga}
            onChange={(e) => setCarga(e.target.value)}
            onBlur={salvarCarga}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
          <span>kg</span>
        </label>
        {item.descanso_seg > 0 && (
          <button className="btn btn--ghost btn--sm" onClick={() => timer.start(item.descanso_seg, `Descanso · ${item.nome}`)}>
            <Icon name="timer" size={16} /> {item.descanso_seg}s
          </button>
        )}
      </div>

      {video && (
        <Modal title={item.nome} onClose={() => setVideo(false)}>
          <ExerciseVideo exercicio={{ nome: item.nome, ...item.exercicios }} />
        </Modal>
      )}
    </li>
  )
}

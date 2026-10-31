import { supabase } from './supabase'
import { addDays, weekStart } from './dates'

const SESSAO_SELECT = '*, sessao_exercicios(*, exercicios(nome, video_url, video_path))'

export async function loadPlano() {
  const { data, error } = await supabase
    .from('treinos')
    .select('*, treino_exercicios(*, exercicios(nome))')
    .order('dia_semana')
  if (error) throw error
  return (data ?? []).map((t) => ({
    ...t,
    treino_exercicios: [...t.treino_exercicios].sort((a, b) => a.ordem - b.ordem),
  }))
}

export async function loadSessoesSemana(semanaInicio) {
  const { data, error } = await supabase.from('sessoes').select(SESSAO_SELECT).eq('semana_inicio', semanaInicio)
  if (error) throw error
  return (data ?? []).map(ordenarItens)
}

function ordenarItens(sessao) {
  return { ...sessao, sessao_exercicios: [...sessao.sessao_exercicios].sort((a, b) => a.ordem - b.ordem) }
}

function snapshot(item, sessaoId) {
  return {
    sessao_id: sessaoId,
    treino_exercicio_id: item.id,
    exercicio_id: item.exercicio_id,
    nome: item.exercicios?.nome ?? 'Exercício',
    ordem: item.ordem,
    series: item.series,
    repeticoes: item.repeticoes,
    carga_planejada: item.carga,
    descanso_seg: item.descanso_seg,
    observacao: item.observacao,
  }
}

// Evita criar a mesma sessão duas vezes quando a tela chama em paralelo
const emAndamento = new Map()

/**
 * Garante que existe a sessão do dia (semana atual ou futura) e que ela segue o plano atual.
 * Exercícios já marcados são preservados; os não marcados são atualizados com o plano.
 */
export function garantirSessao(semanaInicio, treino, sessaoExistente) {
  const chave = `${semanaInicio}-${treino.dia_semana}`
  if (!emAndamento.has(chave)) {
    const p = sincronizar(semanaInicio, treino, sessaoExistente).finally(() => emAndamento.delete(chave))
    emAndamento.set(chave, p)
  }
  return emAndamento.get(chave)
}

async function sincronizar(semanaInicio, treino, sessao) {
  if (!sessao) {
    const { data, error } = await supabase
      .from('sessoes')
      .upsert(
        {
          semana_inicio: semanaInicio,
          dia_semana: treino.dia_semana,
          data: addDays(semanaInicio, treino.dia_semana - 1),
          nome_treino: treino.nome,
        },
        { onConflict: 'user_id,semana_inicio,dia_semana' },
      )
      .select(SESSAO_SELECT)
      .single()
    if (error) throw error
    sessao = data
  }
  if (sessao.concluido) return ordenarItens(sessao)

  const plano = treino.treino_exercicios
  const planoIds = new Set(plano.map((p) => p.id))
  const existentes = new Map(sessao.sessao_exercicios.map((s) => [s.treino_exercicio_id, s]))
  const ops = []

  if (sessao.nome_treino !== treino.nome) {
    ops.push(supabase.from('sessoes').update({ nome_treino: treino.nome }).eq('id', sessao.id))
  }
  // Remove o que saiu do plano (se ainda não foi feito)
  const remover = sessao.sessao_exercicios
    .filter((s) => !s.concluido && s.series_feitas === 0 && !planoIds.has(s.treino_exercicio_id))
    .map((s) => s.id)
  if (remover.length) ops.push(supabase.from('sessao_exercicios').delete().in('id', remover))

  // Adiciona o que entrou no plano
  const novos = plano.filter((p) => !existentes.has(p.id)).map((p) => snapshot(p, sessao.id))
  if (novos.length) ops.push(supabase.from('sessao_exercicios').insert(novos))

  // Atualiza os não iniciados com séries/reps/carga atuais
  for (const p of plano) {
    const s = existentes.get(p.id)
    if (!s || s.concluido || s.series_feitas > 0) continue
    const atual = snapshot(p, sessao.id)
    const mudou = ['nome', 'ordem', 'series', 'repeticoes', 'descanso_seg', 'observacao'].some((k) => (s[k] ?? null) !== (atual[k] ?? null)) ||
      Number(s.carga_planejada ?? -1) !== Number(atual.carga_planejada ?? -1)
    if (mudou) ops.push(supabase.from('sessao_exercicios').update(atual).eq('id', s.id))
  }

  if (!ops.length) return ordenarItens(sessao)
  await Promise.all(ops)
  const { data, error } = await supabase.from('sessoes').select(SESSAO_SELECT).eq('id', sessao.id).single()
  if (error) throw error
  return ordenarItens(data)
}

export async function atualizarItem(id, campos) {
  const { error } = await supabase.from('sessao_exercicios').update(campos).eq('id', id)
  if (error) throw error
}

export async function atualizarSessao(id, campos) {
  const { error } = await supabase.from('sessoes').update(campos).eq('id', id)
  if (error) throw error
}

export function semanaEditavel(semanaInicio) {
  return semanaInicio >= weekStart()
}

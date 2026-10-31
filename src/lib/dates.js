export const DIAS = [
  { n: 1, curto: 'Seg', nome: 'Segunda' },
  { n: 2, curto: 'Ter', nome: 'Terça' },
  { n: 3, curto: 'Qua', nome: 'Quarta' },
  { n: 4, curto: 'Qui', nome: 'Quinta' },
  { n: 5, curto: 'Sex', nome: 'Sexta' },
  { n: 6, curto: 'Sáb', nome: 'Sábado' },
]

const pad = (n) => String(n).padStart(2, '0')

// Datas sempre no fuso local, no formato YYYY-MM-DD
export function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function fromISODate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function today() {
  return toISODate(new Date())
}

export function addDays(iso, days) {
  const d = fromISODate(iso)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

// Segunda-feira da semana da data
export function weekStart(iso = today()) {
  const d = fromISODate(iso)
  const diff = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - diff)
  return toISODate(d)
}

// 1 = segunda ... 7 = domingo
export function weekday(iso = today()) {
  const day = fromISODate(iso).getDay()
  return day === 0 ? 7 : day
}

export function formatDate(iso, opts = { day: '2-digit', month: '2-digit', year: 'numeric' }) {
  if (!iso) return ''
  return fromISODate(iso).toLocaleDateString('pt-BR', opts)
}

export function formatWeek(startIso) {
  const end = addDays(startIso, 5)
  const o = { day: '2-digit', month: 'short' }
  return `${formatDate(startIso, o)} – ${formatDate(end, o)}`
}

export function formatSeconds(total) {
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${pad(s)}`
}

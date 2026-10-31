// Converte links do YouTube em URL de embed; outros links abrem em nova aba
export function youtubeEmbed(url) {
  if (!url) return null
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/)
  return m ? `https://www.youtube.com/embed/${m[1]}` : null
}

export function linkLabel(url) {
  if (!url) return ''
  if (/instagram\.com/.test(url)) return 'Abrir no Instagram'
  if (/tiktok\.com/.test(url)) return 'Abrir no TikTok'
  if (/youtu/.test(url)) return 'Abrir no YouTube'
  return 'Abrir link'
}

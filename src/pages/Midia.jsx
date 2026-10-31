import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { MAX_UPLOAD_MB, removeFile, signedUrl, signedUrls, uploadFile } from '../lib/storage'
import { formatDate, today } from '../lib/dates'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import Modal from '../components/Modal'
import Icon from '../components/Icon'
import { EmptyState, Field, Loading, PageHeader } from '../components/ui'

const VALIDADES = [
  { label: '1 dia', seg: 60 * 60 * 24 },
  { label: '7 dias', seg: 60 * 60 * 24 * 7 },
  { label: '30 dias', seg: 60 * 60 * 24 * 30 },
  { label: '1 ano', seg: 60 * 60 * 24 * 365 },
]

function mesAno(iso) {
  const s = formatDate(iso, { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export default function Midia() {
  const { user } = useAuth()
  const toast = useToast()
  const [midias, setMidias] = useState(null)
  const [urls, setUrls] = useState({})
  const [filtro, setFiltro] = useState('todas')
  const [upload, setUpload] = useState(null)
  const [enviando, setEnviando] = useState('')
  const [aberta, setAberta] = useState(null)
  const [comparando, setComparando] = useState(null) // null | [] | [id, id]

  const load = useCallback(async () => {
    const { data } = await supabase.from('midias').select('*').order('data', { ascending: false }).order('created_at', { ascending: false })
    const lista = data ?? []
    setUrls(await signedUrls('midia', lista.map((m) => m.path)).catch(() => ({})))
    setMidias(lista)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const visiveis = (midias ?? []).filter((m) => filtro === 'todas' || m.tipo === filtro)
  const grupos = useMemo(() => {
    const g = new Map()
    for (const m of visiveis) {
      const k = m.data.slice(0, 7)
      if (!g.has(k)) g.set(k, [])
      g.get(k).push(m)
    }
    return [...g.entries()]
  }, [visiveis])

  async function enviar(e) {
    e.preventDefault()
    const arquivos = upload.arquivos
    try {
      for (let i = 0; i < arquivos.length; i++) {
        setEnviando(`Enviando ${i + 1} de ${arquivos.length}…`)
        const f = arquivos[i]
        const path = await uploadFile('midia', user.id, f)
        const { error } = await supabase.from('midias').insert({
          tipo: f.type.startsWith('video/') ? 'video' : 'foto',
          path,
          data: upload.data,
          legenda: upload.legenda.trim() || null,
        })
        if (error) throw error
      }
      toast(arquivos.length > 1 ? `${arquivos.length} arquivos enviados!` : 'Arquivo enviado!')
      setUpload(null)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setEnviando('')
      load()
    }
  }

  function tocar(m) {
    if (comparando) {
      if (m.tipo !== 'foto') return toast('Só dá para comparar fotos.', 'error')
      const sel = comparando.includes(m.id) ? comparando.filter((x) => x !== m.id) : [...comparando, m.id].slice(-2)
      setComparando(sel)
    } else {
      setAberta(m)
    }
  }

  const fotosComparar = comparando?.length === 2
    ? comparando.map((id) => midias.find((m) => m.id === id)).sort((a, b) => a.data.localeCompare(b.data))
    : null

  if (!midias) return <Loading />

  return (
    <div className="page">
      <PageHeader title="Mídia" subtitle="Seus registros treinando">
        {midias.some((m) => m.tipo === 'foto') && (
          <button className={`btn btn--sm ${comparando ? 'btn--primary' : 'btn--outline'}`} onClick={() => setComparando(comparando ? null : [])}>
            <Icon name="compare" size={18} /> {comparando ? 'Cancelar' : 'Comparar'}
          </button>
        )}
        <label className="btn btn--primary btn--sm">
          <Icon name="upload" size={18} /> Enviar
          <input
            type="file"
            accept="image/*,video/*"
            multiple
            hidden
            onChange={(e) => {
              const arquivos = [...e.target.files]
              e.target.value = ''
              if (arquivos.length) setUpload({ arquivos, data: today(), legenda: '' })
            }}
          />
        </label>
      </PageHeader>

      {comparando && (
        <div className="hint-bar">
          Toque em 2 fotos para comparar ({comparando.length}/2)
        </div>
      )}

      <div className="segmented">
        {[['todas', 'Todas'], ['foto', 'Fotos'], ['video', 'Vídeos']].map(([k, l]) => (
          <button key={k} className={filtro === k ? 'active' : ''} onClick={() => setFiltro(k)}>{l}</button>
        ))}
      </div>

      {visiveis.length === 0 ? (
        <EmptyState icon="camera" title="Nenhuma mídia ainda" text="Envie fotos e vídeos dos seus treinos. Só você consegue ver." />
      ) : (
        grupos.map(([mes, itens]) => (
          <section key={mes}>
            <h3 className="section-title">{mesAno(itens[0].data)}</h3>
            <div className="media-grid">
              {itens.map((m) => (
                <button
                  key={m.id}
                  className={`media-thumb ${comparando?.includes(m.id) ? 'media-thumb--selected' : ''}`}
                  onClick={() => tocar(m)}
                >
                  {m.tipo === 'foto' ? (
                    <img src={urls[m.path]} alt={m.legenda ?? ''} loading="lazy" />
                  ) : (
                    <>
                      <video src={`${urls[m.path]}#t=0.1`} preload="metadata" muted playsInline />
                      <span className="media-thumb__play"><Icon name="play" size={18} /></span>
                    </>
                  )}
                  <span className="media-thumb__date">{formatDate(m.data, { day: '2-digit', month: '2-digit' })}</span>
                </button>
              ))}
            </div>
          </section>
        ))
      )}

      {upload && (
        <Modal
          title={upload.arquivos.length > 1 ? `Enviar ${upload.arquivos.length} arquivos` : 'Enviar arquivo'}
          onClose={() => !enviando && setUpload(null)}
          footer={
            <button form="form-upload" className="btn btn--primary" disabled={!!enviando}>
              {enviando || 'Enviar'}
            </button>
          }
        >
          <form id="form-upload" className="form" onSubmit={enviar}>
            <div className="upload-preview">
              {upload.arquivos.slice(0, 6).map((f, i) => (
                <span key={i}>
                  <Icon name={f.type.startsWith('video/') ? 'video' : 'image'} size={16} /> {f.name}
                </span>
              ))}
              {upload.arquivos.length > 6 && <span>+{upload.arquivos.length - 6} arquivos</span>}
            </div>
            <Field label="Data">
              <input type="date" value={upload.data} max={today()} onChange={(e) => setUpload({ ...upload, data: e.target.value })} required />
            </Field>
            <Field label="Legenda (opcional)">
              <input value={upload.legenda} onChange={(e) => setUpload({ ...upload, legenda: e.target.value })} placeholder="Ex.: PR no agachamento!" />
            </Field>
            <p className="muted small">Fotos são comprimidas automaticamente. Vídeos até {MAX_UPLOAD_MB} MB.</p>
          </form>
        </Modal>
      )}

      {aberta && (
        <Visualizador
          midia={aberta}
          url={urls[aberta.path]}
          onClose={() => setAberta(null)}
          onChange={() => {
            setAberta(null)
            load()
          }}
        />
      )}

      {fotosComparar && (
        <Modal title="Antes e depois" wide onClose={() => setComparando([])}>
          <div className="compare">
            {fotosComparar.map((m) => (
              <figure key={m.id}>
                <img src={urls[m.path]} alt="" />
                <figcaption>{formatDate(m.data)}</figcaption>
              </figure>
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}

function Visualizador({ midia, url, onClose, onChange }) {
  const toast = useToast()
  const [editando, setEditando] = useState(false)
  const [form, setForm] = useState({ data: midia.data, legenda: midia.legenda ?? '' })
  const [compartilhar, setCompartilhar] = useState(false)
  const [validade, setValidade] = useState(VALIDADES[1].seg)
  const [link, setLink] = useState('')

  async function salvar(e) {
    e.preventDefault()
    const { error } = await supabase.from('midias').update({ data: form.data, legenda: form.legenda.trim() || null }).eq('id', midia.id)
    if (error) return toast(error.message, 'error')
    toast('Salvo!')
    onChange()
  }

  async function excluir() {
    if (!confirm('Excluir esta mídia? Não dá para desfazer.')) return
    await removeFile('midia', midia.path)
    await supabase.from('midias').delete().eq('id', midia.id)
    toast('Mídia excluída.')
    onChange()
  }

  async function gerarLink() {
    try {
      const u = await signedUrl('midia', midia.path, validade)
      setLink(u)
      await navigator.clipboard?.writeText(u).then(() => toast('Link copiado!')).catch(() => {})
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  // Envia o próprio arquivo pelo menu de compartilhar do celular (Instagram, WhatsApp…)
  async function enviarArquivo() {
    try {
      const blob = await fetch(url).then((r) => r.blob())
      const ext = midia.path.split('.').pop()
      const file = new File([blob], `maria-fitness-${midia.data}.${ext}`, { type: blob.type })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: midia.legenda ?? 'Maria Fitness' })
      } else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(file)
        a.download = file.name
        a.click()
        URL.revokeObjectURL(a.href)
      }
    } catch (err) {
      if (err.name !== 'AbortError') toast('Não foi possível compartilhar.', 'error')
    }
  }

  return (
    <Modal title={formatDate(midia.data, { day: 'numeric', month: 'long', year: 'numeric' })} wide onClose={onClose}>
      {midia.tipo === 'foto' ? (
        <img className="media-full" src={url} alt={midia.legenda ?? ''} />
      ) : (
        <video className="media-full" src={url} controls playsInline autoPlay />
      )}
      {midia.legenda && !editando && <p className="media-caption">{midia.legenda}</p>}

      {editando ? (
        <form className="form" onSubmit={salvar}>
          <Field label="Data">
            <input type="date" value={form.data} max={today()} onChange={(e) => setForm({ ...form, data: e.target.value })} required />
          </Field>
          <Field label="Legenda">
            <input value={form.legenda} onChange={(e) => setForm({ ...form, legenda: e.target.value })} />
          </Field>
          <div className="row-end">
            <button type="button" className="btn btn--ghost" onClick={() => setEditando(false)}>Cancelar</button>
            <button className="btn btn--primary">Salvar</button>
          </div>
        </form>
      ) : compartilhar ? (
        <div className="share-box">
          <button className="btn btn--primary btn--block" onClick={enviarArquivo}>
            <Icon name="share" size={18} /> Enviar arquivo (Instagram, WhatsApp…)
          </button>
          <p className="muted small">Ou gere um link temporário. Quem tiver o link vê só esta mídia.</p>
          <div className="inline-form">
            <select value={validade} onChange={(e) => { setValidade(Number(e.target.value)); setLink('') }}>
              {VALIDADES.map((v) => (
                <option key={v.seg} value={v.seg}>Válido por {v.label}</option>
              ))}
            </select>
            <button className="btn btn--outline btn--sm" onClick={gerarLink}>
              <Icon name="link" size={16} /> Gerar link
            </button>
          </div>
          {link && <input className="share-link" readOnly value={link} onFocus={(e) => e.target.select()} />}
        </div>
      ) : (
        <div className="media-actions">
          <button className="btn btn--outline btn--sm" onClick={() => setCompartilhar(true)}>
            <Icon name="share" size={18} /> Compartilhar
          </button>
          <button className="btn btn--outline btn--sm" onClick={() => setEditando(true)}>
            <Icon name="edit" size={18} /> Editar
          </button>
          <button className="btn btn--danger-ghost btn--sm" onClick={excluir}>
            <Icon name="trash" size={18} /> Excluir
          </button>
        </div>
      )}
    </Modal>
  )
}

import { useEffect, useState } from 'react'
import { signedUrl } from '../lib/storage'
import { linkLabel, youtubeEmbed } from '../lib/video'
import Icon from './Icon'
import { Loading } from './ui'

// Mostra o vídeo do exercício: arquivo enviado, embed do YouTube ou botão para o link
export default function ExerciseVideo({ exercicio }) {
  const [fileUrl, setFileUrl] = useState(null)

  useEffect(() => {
    if (!exercicio.video_path) return
    signedUrl('exercicios', exercicio.video_path).then(setFileUrl).catch(() => setFileUrl(null))
  }, [exercicio.video_path])

  const embed = youtubeEmbed(exercicio.video_url)

  return (
    <div className="exercise-video">
      {exercicio.video_path &&
        (fileUrl ? <video src={fileUrl} controls playsInline className="media-frame" /> : <Loading />)}
      {embed && (
        <iframe
          className="media-frame"
          src={embed}
          title={exercicio.nome}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      )}
      {exercicio.video_url && !embed && (
        <a className="btn btn--outline btn--block" href={exercicio.video_url} target="_blank" rel="noreferrer">
          <Icon name="link" size={18} /> {linkLabel(exercicio.video_url)}
        </a>
      )}
      {!exercicio.video_path && !exercicio.video_url && <p className="muted">Nenhum vídeo cadastrado.</p>}
    </div>
  )
}

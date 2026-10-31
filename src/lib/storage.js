import { supabase } from './supabase'

export const MAX_UPLOAD_MB = 50

// Reduz fotos para no máximo 1600px e JPEG ~82% antes de enviar
export async function compressImage(file, maxSize = 1600, quality = 0.82) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) return file
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  if (!blob || blob.size >= file.size) return file
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
}

export async function uploadFile(bucket, userId, file) {
  const prepared = file.type.startsWith('image/') ? await compressImage(file) : file
  if (prepared.size > MAX_UPLOAD_MB * 1024 * 1024) {
    throw new Error(`Arquivo maior que ${MAX_UPLOAD_MB} MB.`)
  }
  const ext = (prepared.name.split('.').pop() || 'bin').toLowerCase()
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from(bucket).upload(path, prepared, {
    contentType: prepared.type,
    upsert: false,
  })
  if (error) throw error
  return path
}

export async function signedUrl(bucket, path, seconds = 3600) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, seconds)
  if (error) throw error
  return data.signedUrl
}

export async function signedUrls(bucket, paths, seconds = 3600) {
  if (!paths.length) return {}
  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths, seconds)
  if (error) throw error
  return Object.fromEntries(data.map((d) => [d.path, d.signedUrl]))
}

export async function removeFile(bucket, path) {
  if (!path) return
  await supabase.storage.from(bucket).remove([path])
}

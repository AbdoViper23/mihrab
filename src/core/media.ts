/**
 * Lesson audio: the rules for recordings a mosque uploads itself (MP3/M4A…), shared by the
 * upload dialog, the server action that records the upload, and the players/thumbnails
 * that need to tell an audio file from a video link. Pure: no Supabase, no DOM.
 *
 * Video is not uploaded here: it goes on YouTube and the lesson stores the link.
 */

/** Storage limit per audio file. Matches the bucket's file_size_limit (and Supabase Free's 50 MB cap). */
export const MAX_AUDIO_BYTES = 50 * 1024 * 1024

export const AUDIO_EXTENSIONS = ['.mp3', '.m4a', '.aac', '.ogg', '.oga', '.opus', '.wav'] as const

/** MIME types the bucket accepts for audio (browsers disagree on m4a/aac names). */
export const AUDIO_MIMES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/ogg',
  'audio/opus',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
] as const

/** The `provider` stored on a recording the mosque uploaded (vs 'youtube', 'soundcloud'…). */
export const UPLOAD_PROVIDER = 'upload'

/** `accept` attribute for the audio file input. */
export const AUDIO_ACCEPT = [...AUDIO_EXTENSIONS, 'audio/*'].join(',')

function extensionOf(name: string): string {
  const clean = name.split(/[?#]/)[0].toLowerCase()
  const dot = clean.lastIndexOf('.')
  return dot >= 0 ? clean.slice(dot) : ''
}

/** True for an audio file the mosque may upload (extension decides; MIME must not contradict it). */
export function isAllowedAudioFile(filename: string, mimeType: string): boolean {
  const ext = extensionOf(filename)
  if (!(AUDIO_EXTENSIONS as readonly string[]).includes(ext)) return false
  if (!mimeType || mimeType === 'application/octet-stream') return true
  return mimeType.startsWith('audio/') || mimeType === 'video/mp4' // iOS labels some .m4a as video/mp4
}

/** A video the admin tried to upload: send them to YouTube instead. */
export function isVideoFile(filename: string, mimeType: string): boolean {
  if (mimeType.startsWith('video/') && extensionOf(filename) !== '.m4a') return true
  return ['.mp4', '.mov', '.mkv', '.webm', '.avi', '.3gp', '.m4v'].includes(extensionOf(filename))
}

/** True when a recording URL (public storage URL or any link) points at an audio file. */
export function isAudioUrl(url: string | null | undefined): boolean {
  if (!url) return false
  try {
    return (AUDIO_EXTENSIONS as readonly string[]).includes(extensionOf(new URL(url).pathname))
  } catch {
    return false
  }
}

/**
 * Content-Type for the upload request, from the extension only. Browsers label the same file
 * differently (audio/x-m4a, video/mp4, audio/vnd.wave…), and the bucket accepts an exact list,
 * so the browser's label is never forwarded. Every value here is in the bucket's list.
 */
export function audioContentType(filename: string): string {
  switch (extensionOf(filename)) {
    case '.mp3':
      return 'audio/mpeg'
    case '.m4a':
      return 'audio/mp4'
    case '.aac':
      return 'audio/aac'
    case '.ogg':
    case '.oga':
      return 'audio/ogg'
    case '.opus':
      return 'audio/opus'
    case '.wav':
      return 'audio/wav'
    default:
      return 'application/octet-stream'
  }
}

/** Link that downloads instead of opening (Supabase public URLs honour `?download=`). */
export function audioDownloadUrl(url: string): string {
  if (!url.includes('/storage/v1/object/public/')) return url
  return `${url}${url.includes('?') ? '&' : '?'}download=`
}

/**
 * Object path for an uploaded recording: `<mosque>/<series>/audio/<uuid>.<ext>`. The first
 * segment is what the storage policy checks (mosque admins only). The original file name
 * is not kept in the path: Arabic names would be stripped to dashes anyway.
 */
export function buildAudioPath(mosqueId: string, seriesId: string, uuid: string, filename: string): string {
  const ext = extensionOf(filename)
  const safeExt = (AUDIO_EXTENSIONS as readonly string[]).includes(ext) ? ext : '.mp3'
  return `${mosqueId}/${seriesId}/audio/${uuid}${safeExt}`
}

/** True when `path` is an audio object of this mosque's series (what the server action accepts). */
export function isAudioPathFor(path: string, mosqueId: string, seriesId: string): boolean {
  const prefix = `${mosqueId}/${seriesId}/audio/`
  if (!path.startsWith(prefix)) return false
  const rest = path.slice(prefix.length)
  return /^[0-9a-f-]{36}\.[a-z0-9]{2,4}$/i.test(rest) && isAllowedAudioFile(rest, '')
}

/** "1:05:09" / "4:07" for a player clock. */
export function formatClock(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00'
  const s = Math.floor(totalSeconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m)
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`
}

/** "12.4 MB" for upload hints. */
export function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`
}

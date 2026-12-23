'use client'

import { createClient } from '@/lib/supabase/client'
import { audioContentType, buildAudioPath } from '@/core/media'

export type AudioUploadError = 'auth' | 'tooLarge' | 'type' | 'network' | 'aborted' | 'failed'

export interface AudioUpload {
  /** Resolves with the storage path once the file is in the bucket. */
  done: Promise<string>
  abort: () => void
}

/**
 * Uploads a lesson recording from the browser straight to the 'lesson-files' bucket, with
 * progress (supabase-js upload has no progress events, so this is a plain XHR to the
 * Storage REST endpoint with the user's session token). The bucket's policy only lets
 * mosque admins write under their mosque's folder.
 *
 * Storage-agnostic on purpose: when audio moves to R2, only this file and the server
 * action change (presigned PUT instead of the Supabase endpoint).
 */
export function uploadLessonAudio(
  params: { mosqueId: string; seriesId: string; file: File },
  onProgress: (fraction: number) => void,
): AudioUpload {
  const xhr = new XMLHttpRequest()
  let aborted = false

  const done = (async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    const supabase = createClient()
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!url || !key || !token) throw uploadError('auth')
    if (aborted) throw uploadError('aborted')

    const path = buildAudioPath(params.mosqueId, params.seriesId, crypto.randomUUID(), params.file.name)
    const endpoint = `${url}/storage/v1/object/lesson-files/${path.split('/').map(encodeURIComponent).join('/')}`

    await new Promise<void>((resolve, reject) => {
      xhr.open('POST', endpoint)
      xhr.setRequestHeader('Authorization', `Bearer ${token}`)
      xhr.setRequestHeader('apikey', key)
      xhr.setRequestHeader('x-upsert', 'false')
      xhr.setRequestHeader('cache-control', 'max-age=31536000')
      xhr.setRequestHeader('Content-Type', audioContentType(params.file.name, params.file.type))
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(Math.min(event.loaded / event.total, 1))
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) return resolve()
        const body = xhr.responseText.toLowerCase()
        if (xhr.status === 413 || body.includes('exceeded the maximum')) return reject(uploadError('tooLarge'))
        if (body.includes('mime type')) return reject(uploadError('type'))
        if (xhr.status === 401 || xhr.status === 403) return reject(uploadError('auth'))
        reject(uploadError('failed'))
      }
      xhr.onerror = () => reject(uploadError('network'))
      xhr.onabort = () => reject(uploadError('aborted'))
      xhr.send(params.file)
    })
    onProgress(1)
    return path
  })()

  return {
    done,
    abort: () => {
      aborted = true
      xhr.abort()
    },
  }
}

function uploadError(code: AudioUploadError): Error & { code: AudioUploadError } {
  return Object.assign(new Error(code), { code })
}

export function audioUploadErrorCode(err: unknown): AudioUploadError {
  const code = (err as { code?: unknown })?.code
  return typeof code === 'string' &&
    ['auth', 'tooLarge', 'type', 'network', 'aborted', 'failed'].includes(code)
    ? (code as AudioUploadError)
    : 'failed'
}

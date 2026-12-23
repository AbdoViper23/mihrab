import { describe, expect, it } from 'vitest'
import {
  AUDIO_EXTENSIONS,
  audioContentType,
  audioDownloadUrl,
  buildAudioPath,
  formatClock,
  isAllowedAudioFile,
  isAudioPathFor,
  isAudioUrl,
  isVideoFile,
} from './media'

const MOSQUE = '3840305f-3ece-40fc-8c6e-810a0d6863da'
const SERIES = 'ccc6c418-7b68-4e02-92e2-4fb827fddee6'
const UUID = '0b0f6a43-6f3c-4d47-9a55-0a2c7a3c1e10'

describe('isAllowedAudioFile', () => {
  it('accepts mp3/m4a with or without a MIME type', () => {
    expect(isAllowedAudioFile('درس التفسير.mp3', 'audio/mpeg')).toBe(true)
    expect(isAllowedAudioFile('lesson.M4A', '')).toBe(true)
    expect(isAllowedAudioFile('voice memo.m4a', 'video/mp4')).toBe(true) // iOS
    expect(isAllowedAudioFile('lesson.mp3', 'application/octet-stream')).toBe(true)
  })

  it('rejects documents, videos and spoofed extensions', () => {
    expect(isAllowedAudioFile('notes.pdf', 'application/pdf')).toBe(false)
    expect(isAllowedAudioFile('lesson.mp4', 'video/mp4')).toBe(false)
    expect(isAllowedAudioFile('lesson.mp3', 'application/pdf')).toBe(false)
  })
})

describe('isVideoFile', () => {
  it('spots videos so the dialog can point to YouTube', () => {
    expect(isVideoFile('khutbah.mp4', 'video/mp4')).toBe(true)
    expect(isVideoFile('clip.MOV', '')).toBe(true)
    expect(isVideoFile('voice memo.m4a', 'video/mp4')).toBe(false)
    expect(isVideoFile('lesson.mp3', 'audio/mpeg')).toBe(false)
  })
})

describe('isAudioUrl', () => {
  it('detects audio by the URL path', () => {
    expect(
      isAudioUrl(`https://x.supabase.co/storage/v1/object/public/lesson-files/${MOSQUE}/${SERIES}/audio/${UUID}.mp3`),
    ).toBe(true)
    expect(isAudioUrl('https://cdn.example.com/a.m4a?token=1')).toBe(true)
    expect(isAudioUrl('https://www.youtube.com/watch?v=abc')).toBe(false)
    expect(isAudioUrl('https://example.com/file.pdf')).toBe(false)
    expect(isAudioUrl(null)).toBe(false)
    expect(isAudioUrl('not a url.mp3')).toBe(false)
  })
})

describe('audio paths', () => {
  it('builds a path the storage policy and the action both accept', () => {
    const path = buildAudioPath(MOSQUE, SERIES, UUID, 'درس.MP3')
    expect(path).toBe(`${MOSQUE}/${SERIES}/audio/${UUID}.mp3`)
    expect(isAudioPathFor(path, MOSQUE, SERIES)).toBe(true)
  })

  it('rejects paths outside the series or with other files', () => {
    expect(isAudioPathFor(`${MOSQUE}/${SERIES}/audio/${UUID}.pdf`, MOSQUE, SERIES)).toBe(false)
    expect(isAudioPathFor(`${MOSQUE}/other/audio/${UUID}.mp3`, MOSQUE, SERIES)).toBe(false)
    expect(isAudioPathFor(`${MOSQUE}/${SERIES}/audio/../../x/${UUID}.mp3`, MOSQUE, SERIES)).toBe(false)
    expect(isAudioPathFor(`${MOSQUE}/${SERIES}/${UUID}-notes.pdf`, MOSQUE, SERIES)).toBe(false)
  })
})

describe('formatting', () => {
  it('formats the player clock', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(247)).toBe('4:07')
    expect(formatClock(3909)).toBe('1:05:09')
    expect(formatClock(Number.NaN)).toBe('0:00')
  })

  it('derives the content type from the extension, always one the bucket accepts', () => {
    // Must match the allowed_mime_types of the lesson-files bucket (migration 20261223120000).
    const bucket = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/aac',
      'audio/ogg', 'audio/opus', 'audio/wav', 'audio/x-wav', 'audio/wave']
    for (const ext of AUDIO_EXTENSIONS) {
      expect(bucket).toContain(audioContentType(`lesson${ext}`))
    }
    expect(audioContentType('a.M4A')).toBe('audio/mp4')
  })

  it('makes storage links download instead of navigating away', () => {
    expect(audioDownloadUrl('https://x.supabase.co/storage/v1/object/public/lesson-files/a.mp3')).toBe(
      'https://x.supabase.co/storage/v1/object/public/lesson-files/a.mp3?download=',
    )
    expect(audioDownloadUrl('https://cdn.example.com/a.mp3')).toBe('https://cdn.example.com/a.mp3')
  })
})

import { describe, expect, it } from 'vitest'
import { detectResourceProvider } from './library'
import {
  attachResourceLinkSchema,
  buildLessonFilePath,
  isAllowedLessonFile,
  lessonSessionSchema,
  sanitizeLessonFilename,
} from './schemas/library'

describe('detectResourceProvider', () => {
  it('detects youtube, soundcloud, drive, telegram, and other providers', () => {
    expect(detectResourceProvider('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('youtube')
    expect(detectResourceProvider('https://youtu.be/dQw4w9WgXcQ')).toBe('youtube')
    expect(detectResourceProvider('https://soundcloud.com/imam/tafsir-ep1')).toBe('soundcloud')
    expect(detectResourceProvider('https://drive.google.com/file/d/abc/view')).toBe('drive')
    expect(detectResourceProvider('https://t.me/masjidalnoor/42')).toBe('telegram')
    expect(detectResourceProvider('https://example.org/lecture.mp3')).toBe('other')
  })
})

describe('library file helpers and schemas', () => {
  it('validates allowed pdf/pptx/docx files and rejects executables/images', () => {
    expect(isAllowedLessonFile('notes.pdf', 'application/pdf')).toBe(true)
    expect(
      isAllowedLessonFile(
        'slides.pptx',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ),
    ).toBe(true)
    expect(
      isAllowedLessonFile(
        'handout.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ),
    ).toBe(true)
    expect(isAllowedLessonFile('photo.png', 'image/png')).toBe(false)
    expect(isAllowedLessonFile('script.exe', 'application/octet-stream')).toBe(false)
  })

  it('sanitizes filenames and builds the expected storage path', () => {
    expect(sanitizeLessonFilename('../Week 1 Notes (Final).pdf')).toBe('Week-1-Notes-Final-.pdf')
    expect(buildLessonFilePath('mosque-1', 'series-2', 'uuid-3', 'slides 1.pdf')).toBe(
      'mosque-1/series-2/uuid-3-slides-1.pdf',
    )
  })

  it('validates session and external resource schemas', () => {
    expect(
      lessonSessionSchema.safeParse({
        session_date: '2026-12-12',
        title: 'Ep. 1 — Introduction',
        summary: 'Overview of Surah Yusuf',
      }).success,
    ).toBe(true)

    expect(
      attachResourceLinkSchema.safeParse({
        title: 'YouTube Recording',
        url: 'https://youtu.be/dQw4w9WgXcQ',
      }).success,
    ).toBe(true)

    expect(
      attachResourceLinkSchema.safeParse({
        title: 'Bad link',
        url: 'javascript:alert(1)',
      }).success,
    ).toBe(false)
  })
})

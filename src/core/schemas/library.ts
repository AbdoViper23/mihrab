import { z } from 'zod'

export const MAX_LESSON_FILE_BYTES = 20 * 1024 * 1024 // 20 MB

export const ALLOWED_LESSON_FILE_MIMES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const

export const ALLOWED_LESSON_FILE_EXTENSIONS = ['.pdf', '.pptx', '.docx'] as const

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))

export const lessonSessionSchema = z.object({
  session_date: z.string().trim().regex(DATE_RE, 'Session date must be YYYY-MM-DD'),
  title: optionalTrimmed(200),
  summary: optionalTrimmed(2000),
})

export const attachResourceLinkSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(200, 'Title must be at most 200 characters'),
  url: z
    .string()
    .trim()
    .max(1000)
    .regex(/^https?:\/\/.+/i, 'URL must start with http:// or https://'),
  kind: z.enum(['recording', 'link']).default('recording'),
})

export const uploadLessonFileMetaSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(200, 'Title must be at most 200 characters'),
})

export function isAllowedLessonFile(filename: string, mimeType: string): boolean {
  const lowerName = filename.toLowerCase()
  const hasAllowedExt = ALLOWED_LESSON_FILE_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
  if (!hasAllowedExt) return false

  if (!mimeType || mimeType === 'application/octet-stream') {
    return true
  }
  return (ALLOWED_LESSON_FILE_MIMES as readonly string[]).includes(mimeType)
}

export function sanitizeLessonFilename(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? 'file.pdf'
  const cleaned = base
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return cleaned.slice(0, 120) || 'file.pdf'
}

export function buildLessonFilePath(
  mosqueId: string,
  seriesId: string,
  uuid: string,
  filename: string,
): string {
  return `${mosqueId}/${seriesId}/${uuid}-${sanitizeLessonFilename(filename)}`
}

export type LessonSessionInput = z.input<typeof lessonSessionSchema>
export type LessonSessionValues = z.output<typeof lessonSessionSchema>
export type AttachResourceLinkInput = z.input<typeof attachResourceLinkSchema>
export type AttachResourceLinkValues = z.output<typeof attachResourceLinkSchema>

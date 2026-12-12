import { z } from 'zod'

export const LESSON_TOPICS = [
  'quran',
  'tafsir',
  'hadith',
  'fiqh',
  'aqeedah',
  'seerah',
  'tajweed',
  'arabic',
  'family',
  'general',
] as const

export const LESSON_AUDIENCES = ['everyone', 'men', 'women', 'youth', 'kids'] as const

export const LESSON_LEVELS = ['all', 'beginner', 'intermediate', 'advanced'] as const

export const LESSON_RECURRENCES = ['weekly', 'once'] as const

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))

const optionalDate = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || DATE_RE.test(v), { message: 'Date must be YYYY-MM-DD' })
  .transform((v) => (v && v.length > 0 ? v : null))

export const lessonSeriesSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Title must be at least 2 characters')
      .max(200, 'Title must be at most 200 characters'),
    description: optionalTrimmedString(2000),
    teacher_name: z.string().trim().max(120).optional().default(''),
    topic: z.enum(LESSON_TOPICS),
    audience: z.enum(LESSON_AUDIENCES),
    level: z.enum(LESSON_LEVELS),
    recurrence: z.enum(LESSON_RECURRENCES),
    days_of_week: z
      .array(z.number().int().min(0).max(6))
      .default([])
      .transform((days) => Array.from(new Set(days)).sort((a, b) => a - b)),
    start_time: z
      .string()
      .trim()
      .regex(TIME_RE, 'Start time must be in HH:MM format'),
    duration_minutes: z
      .number({ message: 'Duration must be a number' })
      .int('Duration must be a whole number')
      .min(5, 'Duration must be at least 5 minutes')
      .max(600, 'Duration must be at most 600 minutes'),
    starts_on: optionalDate,
    ends_on: optionalDate,
    location_note: optionalTrimmedString(300),
  })
  .superRefine((data, ctx) => {
    if (data.recurrence === 'weekly' && data.days_of_week.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['days_of_week'],
        message: 'Select at least one day of the week',
      })
    }
    if (data.recurrence === 'once' && !data.starts_on) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['starts_on'],
        message: 'Date is required for a one-time lesson',
      })
    }
    if (data.starts_on && data.ends_on && data.ends_on < data.starts_on) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ends_on'],
        message: 'End date must be on or after the start date',
      })
    }
  })

export type LessonSeriesInput = z.input<typeof lessonSeriesSchema>
export type LessonSeriesValues = z.output<typeof lessonSeriesSchema>

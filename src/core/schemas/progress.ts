import { z } from 'zod'
import { getSurah } from '@/core/quran/surahs'

export const attendanceStatusSchema = z.enum(['present', 'absent', 'late', 'excused'])
export const progressKindSchema = z.enum(['memorization', 'revision'])

export const progressEntrySchema = z
  .object({
    student_id: z.string().uuid('Invalid student id'),
    session_id: z.string().uuid().optional().nullable(),
    kind: progressKindSchema,
    surah_from: z.number().int().min(1).max(114),
    ayah_from: z.number().int().min(1),
    surah_to: z.number().int().min(1).max(114),
    ayah_to: z.number().int().min(1),
    tajweed_rating: z.number().int().min(1).max(5).optional().nullable(),
    fluency_rating: z.number().int().min(1).max(5).optional().nullable(),
    grade: z.number().min(0).max(100).optional().nullable(),
    note: z
      .string()
      .trim()
      .max(1000)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .superRefine((val, ctx) => {
    const fromSurah = getSurah(val.surah_from)
    if (fromSurah && val.ayah_from > fromSurah.ayahCount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ayah_from'],
        message: `${fromSurah.nameEnglish} has ${fromSurah.ayahCount} ayahs`,
      })
    }

    const toSurah = getSurah(val.surah_to)
    if (toSurah && val.ayah_to > toSurah.ayahCount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ayah_to'],
        message: `${toSurah.nameEnglish} has ${toSurah.ayahCount} ayahs`,
      })
    }

    if (
      val.surah_to < val.surah_from ||
      (val.surah_to === val.surah_from && val.ayah_to < val.ayah_from)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ayah_to'],
        message: 'End surah/ayah must be at or after start surah/ayah',
      })
    }
  })

export const attendanceItemSchema = z.object({
  student_id: z.string().uuid('Invalid student id'),
  status: attendanceStatusSchema,
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
})

export const saveSessionRecordsSchema = z.object({
  circle_id: z.string().uuid('Invalid circle id'),
  session_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid session date'),
  session_title: z
    .string()
    .trim()
    .max(160)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  attendance: z.array(attendanceItemSchema).default([]),
  progress: z.array(progressEntrySchema).default([]),
})

export const sendMessageSchema = z.object({
  student_id: z.string().uuid('Invalid student id'),
  body: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(4000, 'Message is too long'),
})

export type AttendanceStatus = z.infer<typeof attendanceStatusSchema>
export type ProgressKind = z.infer<typeof progressKindSchema>
export type ProgressEntryInput = z.input<typeof progressEntrySchema>
export type ProgressEntryValues = z.output<typeof progressEntrySchema>
export type AttendanceItemValues = z.output<typeof attendanceItemSchema>
export type SaveSessionRecordsInput = z.input<typeof saveSessionRecordsSchema>
export type SaveSessionRecordsValues = z.output<typeof saveSessionRecordsSchema>

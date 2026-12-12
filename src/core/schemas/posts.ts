import { z } from 'zod'

export const POST_KINDS = ['announcement', 'event'] as const

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))

const optionalIsoDateTime = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || !Number.isNaN(Date.parse(v)), {
    message: 'Please enter a valid date and time',
  })
  .transform((v) => (v && v.length > 0 ? new Date(v).toISOString() : null))

export const createPostSchema = z
  .object({
    kind: z.enum(POST_KINDS).default('announcement'),
    title: z
      .string()
      .trim()
      .min(2, 'Title must be at least 2 characters')
      .max(200, 'Title must be at most 200 characters'),
    body: optionalTrimmed(4000),
    starts_at: optionalIsoDateTime,
    ends_at: optionalIsoDateTime,
  })
  .superRefine((data, ctx) => {
    if (data.kind === 'event' && !data.starts_at) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['starts_at'],
        message: 'Start date and time are required for an event',
      })
    }
    if (data.starts_at && data.ends_at && Date.parse(data.ends_at) < Date.parse(data.starts_at)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ends_at'],
        message: 'End time must be after start time',
      })
    }
  })

export type CreatePostInput = z.input<typeof createPostSchema>
export type CreatePostValues = z.output<typeof createPostSchema>

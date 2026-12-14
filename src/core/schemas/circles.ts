import { z } from 'zod'

export const circleTypeSchema = z.enum(['learning', 'friends'])
export const circleInviteRoleSchema = z.enum(['teacher', 'parent', 'student', 'member'])

const heatmapGoalField = z
  .string()
  .trim()
  .max(160, 'Goal must be at most 160 characters')
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))

export const learningSettingsSchema = z.object({
  attendance: z.boolean().default(true),
  progress: z.boolean().default(true),
  grades: z.boolean().default(false),
  parent_notes: z.boolean().default(true),
  heatmap: z.boolean().default(false),
  heatmap_goal: heatmapGoalField,
})

/** Friends circles: group chat + optional consistency heatmap. */
export const friendsSettingsSchema = z.object({
  chat: z.boolean().default(true),
  heatmap: z.boolean().default(false),
  heatmap_goal: heatmapGoalField,
})

const circleBaseFields = {
  name: z
    .string()
    .trim()
    .min(2, 'Circle name must be at least 2 characters')
    .max(120, 'Circle name must be at most 120 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description is too long')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  mosque_id: z
    .string()
    .uuid()
    .optional()
    .nullable()
    .or(z.literal('').transform(() => null)),
  listed: z.boolean().default(false),
}

/**
 * Settings are discriminated by the circle type, so a friends circle's `{ chat }` is never
 * parsed as (all-default) learning settings and learning keys never leak into a friends circle.
 * Omitted settings fall back to the database defaults in `create_circle`.
 */
export const createCircleSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('learning'),
    ...circleBaseFields,
    settings: learningSettingsSchema.optional(),
  }),
  z.object({
    type: z.literal('friends'),
    ...circleBaseFields,
    settings: friendsSettingsSchema.optional(),
  }),
])

/**
 * Editing a circle: name, description and settings. The type can't change after creation,
 * so it only selects which settings shape applies (the action checks it against the circle).
 */
export const updateCircleSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('learning'),
    name: circleBaseFields.name,
    description: circleBaseFields.description,
    settings: learningSettingsSchema,
  }),
  z.object({
    type: z.literal('friends'),
    name: circleBaseFields.name,
    description: circleBaseFields.description,
    settings: friendsSettingsSchema,
  }),
])

export const studentNameSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, 'Student name is required')
    .max(120, 'Student name must be at most 120 characters'),
})

export const createInviteSchema = z
  .object({
    circle_id: z.string().uuid('Invalid circle id'),
    role: circleInviteRoleSchema,
    student_id: z.string().uuid('Invalid student id').optional().nullable(),
    expires_in_days: z.number().int().min(1).max(90).optional().nullable(),
  })
  .refine((val) => (val.role === 'parent') === Boolean(val.student_id), {
    message: 'Parent invites must be linked to a student',
    path: ['student_id'],
  })

export const acceptInviteSchema = z.object({
  code: z
    .string()
    .trim()
    .min(4, 'Invite code is too short')
    .max(64, 'Invite code is too long'),
})

export type UpdateCircleInput = z.input<typeof updateCircleSchema>
export type UpdateCircleValues = z.output<typeof updateCircleSchema>
export type CreateCircleInput = z.input<typeof createCircleSchema>
export type CreateCircleValues = z.output<typeof createCircleSchema>
export type CreateInviteInput = z.input<typeof createInviteSchema>
export type CreateInviteValues = z.output<typeof createInviteSchema>

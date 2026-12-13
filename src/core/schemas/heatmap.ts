import { z } from 'zod'

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)')

export const toggleCheckinSchema = z.object({
  circle_id: z.string().uuid('Invalid circle id'),
  checkin_date: isoDateSchema,
})

export const setHeatmapVisibilitySchema = z.object({
  circle_id: z.string().uuid('Invalid circle id'),
  visible: z.boolean(),
})

export type ToggleCheckinInput = z.input<typeof toggleCheckinSchema>
export type SetHeatmapVisibilityInput = z.input<typeof setHeatmapVisibilitySchema>

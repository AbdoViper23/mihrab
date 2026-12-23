import { z } from 'zod'

export const ALLOWED_REACTIONS = ['👍', '❤️', '🤲', '✅'] as const

export type CircleReaction = (typeof ALLOWED_REACTIONS)[number]

export const circleReactionSchema = z.enum(ALLOWED_REACTIONS)

export const sendCircleMessageSchema = z.object({
  circle_id: z.string().uuid('Invalid circle id'),
  body: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message is too long (max 2000 characters)'),
  /** Client-picked id (optimistic send / retry). */
  id: z.string().uuid().optional(),
  reply_to: z.string().uuid().nullish(),
})

export const deleteCircleMessageSchema = z.object({
  message_id: z.string().uuid('Invalid message id'),
  circle_id: z.string().uuid('Invalid circle id'),
})

export const toggleCircleReactionSchema = z.object({
  message_id: z.string().uuid('Invalid message id'),
  circle_id: z.string().uuid('Invalid circle id'),
  reaction: circleReactionSchema,
})

export type SendCircleMessageInput = z.input<typeof sendCircleMessageSchema>
export type DeleteCircleMessageInput = z.input<typeof deleteCircleMessageSchema>
export type ToggleCircleReactionInput = z.input<typeof toggleCircleReactionSchema>

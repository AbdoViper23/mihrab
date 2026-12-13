import type { Json } from '@/core/database.types'
import { parseLearningSettings, type CircleType, type LearningCircleSettings } from '@/core/circles'

/** A friends circle's settings: `{ chat, habit }` (create_circle default `chat: true`). */
export function readFriendsChat(raw: Json): boolean {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return (raw as Record<string, unknown>).chat !== false
  }
  return true
}

export type CircleFeature = 'attendance' | 'progress' | 'grades' | 'parentChat' | 'groupChat'

/**
 * The features switched on for a circle, by type. Learning settings never apply to a
 * friends circle (parseLearningSettings would report them all as on).
 */
export function enabledFeatures(type: CircleType, raw: Json): CircleFeature[] {
  if (type === 'friends') return readFriendsChat(raw) ? ['groupChat'] : []
  const s: LearningCircleSettings = parseLearningSettings(raw)
  const out: CircleFeature[] = []
  if (s.attendance) out.push('attendance')
  if (s.progress) out.push('progress')
  if (s.grades) out.push('grades')
  if (s.parent_notes) out.push('parentChat')
  return out
}

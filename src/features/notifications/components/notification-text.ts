import { extractNotificationData, type NotificationRow } from '@/core/notifications'

type NotificationTranslator = (
  key: string,
  values?: Record<string, string | number>,
) => string

export function formatNotificationTitle(
  notification: Pick<NotificationRow, 'type' | 'title' | 'data'>,
  t: NotificationTranslator,
): string {
  const data = extractNotificationData(notification.data)

  switch (notification.type) {
    case 'lesson.new':
      if (data.mosque_name) {
        return t('types.lesson.new', { mosque: data.mosque_name })
      }
      return notification.title
    case 'post.new':
      if (data.mosque_name && data.title) {
        return t('types.post.new', { mosque: data.mosque_name, title: data.title })
      }
      return notification.title
    case 'recording.new':
      if (data.series_title) {
        return t('types.recording.new', { series: data.series_title })
      }
      return notification.title
    case 'progress.new':
      if (data.student_name) {
        return t('types.progress.new', { student: data.student_name })
      }
      return notification.title
    case 'message.new':
      if (data.student_name) {
        return t('types.message.new', { student: data.student_name })
      }
      return notification.title
    default:
      return notification.title
  }
}

export function formatNotificationBody(
  notification: Pick<NotificationRow, 'type' | 'body' | 'data'>,
): string | null {
  const data = extractNotificationData(notification.data)
  if ((notification.type === 'lesson.new' || notification.type === 'recording.new') && data.title) {
    return data.title
  }
  return notification.body
}

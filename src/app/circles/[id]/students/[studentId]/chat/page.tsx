import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, getSessionUser, isSupabaseConfigured } from '@/lib/supabase/server'
import { firstUnreadId } from '@/core/chat'
import { getChatReadPointer, markChatRead } from '@/core/circle-chat'
import { getCircle, parseLearningSettings } from '@/core/circles'
import { listMessages, markStudentNotificationsRead } from '@/core/progress'
import { getStudent } from '@/core/students'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { ChatScreen } from '@/features/chat/components/chat-screen'
import { StudentChatRoom } from '@/features/chat/components/student-chat-room'

export default async function StudentChatPage({
  params,
}: {
  params: Promise<{ id: string; studentId: string }>
}) {
  const { id, studentId } = await params
  const t = await getTranslations()
  const studentHref = `/circles/${id}/students/${studentId}`

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back="/circles" />
        <EmptyState
          icon={WarningCircleIcon}
          title={t('circles.notConfigured.title')}
          body={t('circles.notConfigured.description')}
        />
      </>
    )
  }

  const user = await getSessionUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(`${studentHref}/chat`)}`)

  const supabase = await createClient()
  const [student, detail, messages, pointer] = await Promise.all([
    getStudent(supabase, id, studentId),
    getCircle(supabase, id, user.id),
    listMessages(supabase, studentId),
    getChatReadPointer(supabase, studentId),
  ])
  if (!student || !detail) notFound()
  if (!detail.isStaff && !parseLearningSettings(detail.circle.settings).parent_notes) redirect(studentHref)

  await Promise.all([
    markStudentNotificationsRead(supabase, id, studentId, 'messages').catch(() => undefined),
    markChatRead(supabase, studentId),
  ])

  const unreadId = firstUnreadId(
    messages.map((m) => ({ id: m.id, authorId: m.author_id, createdAt: m.created_at })),
    pointer,
    user.id,
  )

  return (
    <ChatScreen
      back="/circles"
      title={student.display_name}
      subtitle={t('chat.screen.private', { student: student.display_name })}
      avatarName={student.display_name}
      infoHref={studentHref}
      infoLabel={detail.circle.name}
    >
      <StudentChatRoom
        circleId={id}
        studentId={studentId}
        studentName={student.display_name}
        currentUserId={user.id}
        isStaff={detail.isStaff}
        initialMessages={messages}
        firstUnreadId={unreadId}
      />
    </ChatScreen>
  )
}

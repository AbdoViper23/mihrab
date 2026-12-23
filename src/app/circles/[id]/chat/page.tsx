import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, getSessionUser, isSupabaseConfigured } from '@/lib/supabase/server'
import { firstUnreadId } from '@/core/chat'
import { getChatReadPointer, listCircleMessages, markChatRead } from '@/core/circle-chat'
import { getCircle, parseLearningSettings, readFriendsChat } from '@/core/circles'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { ChatScreen } from '@/features/chat/components/chat-screen'
import { CircleChatRoom } from '@/features/chat/components/circle-chat-room'
import { ReadOnlyBar } from '@/features/chat/components/read-only-bar'

export default async function CircleChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const t = await getTranslations()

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
  if (!user) redirect(`/login?next=${encodeURIComponent(`/circles/${id}/chat`)}`)

  const supabase = await createClient()
  const detail = await getCircle(supabase, id, user.id)
  if (!detail || !detail.myRole) notFound()

  const { circle } = detail
  if (circle.type === 'friends' && !readFriendsChat(circle.settings)) redirect(`/circles/${id}`)

  // Read the pointer before moving it: it places the "New messages" divider.
  const [messages, pointer] = await Promise.all([
    listCircleMessages(supabase, id, { limit: 100, currentUserId: user.id }),
    getChatReadPointer(supabase, id),
  ])
  await markChatRead(supabase, id)

  const canSend = circle.type === 'friends' || detail.isStaff
  const unreadId = firstUnreadId(
    messages.map((m) => ({ id: m.id, authorId: m.author_id, createdAt: m.created_at })),
    pointer,
    user.id,
  )
  const subtitle =
    circle.type === 'friends'
      ? t('chat.screen.members', { count: detail.members.length })
      : detail.isStaff
        ? t('chat.screen.announcementsStaff')
        : t('chat.screen.announcements')
  const parentChat = circle.type === 'learning' && parseLearningSettings(circle.settings).parent_notes

  return (
    <ChatScreen
      back="/circles"
      title={circle.name}
      subtitle={subtitle}
      avatarName={circle.name}
      infoHref={`/circles/${id}`}
      infoLabel={t('chat.screen.info')}
    >
      <CircleChatRoom
        circleId={id}
        circleType={circle.type}
        currentUserId={user.id}
        isStaff={detail.isStaff}
        canSend={canSend}
        initialMessages={messages}
        firstUnreadId={unreadId}
        readOnlyFooter={
          <ReadOnlyBar circleId={id} childThreads={parentChat ? detail.myChildren : []} />
        }
      />
    </ChatScreen>
  )
}

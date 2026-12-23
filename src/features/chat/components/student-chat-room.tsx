'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { ChatsCircleIcon, LockSimpleIcon } from '@phosphor-icons/react'
import { listMessages, type StudentMessageWithAuthor } from '@/core/progress'
import { sendMessageAction } from '@/features/circles/actions'
import { markThreadReadClient } from '@/features/chat/client-reads'
import { NOTIFICATION_RECEIVED_EVENT } from '@/features/notifications/components/notification-bell'
import { createClient } from '@/lib/supabase/client'
import { authorizeRealtime } from '@/lib/supabase/realtime'
import { EmptyState } from '@/components/social/empty-state'
import { ChatThread, type ChatMessage } from './chat-thread'

function toChatMessage(m: StudentMessageWithAuthor): ChatMessage {
  return {
    id: m.id,
    authorId: m.author_id,
    authorName: m.author_name,
    body: m.body,
    createdAt: m.created_at,
    reactions: [],
    reply: null,
  }
}

export interface StudentChatRoomProps {
  circleId: string
  studentId: string
  studentName: string
  currentUserId: string
  isStaff: boolean
  initialMessages: StudentMessageWithAuthor[]
  firstUnreadId: string | null
}

/** The private thread between a student's teachers and their parent. */
export function StudentChatRoom({
  circleId,
  studentId,
  studentName,
  currentUserId,
  isStaff,
  initialMessages,
  firstUnreadId,
}: StudentChatRoomProps) {
  const t = useTranslations('chat')
  const [messages, setMessages] = useState(initialMessages)
  const readTimer = useRef<number | null>(null)

  const reload = useCallback(async () => {
    try {
      setMessages(await listMessages(createClient(), studentId))
    } catch {
      // Keep what we have.
    }
  }, [studentId])

  const arrived = useCallback(() => {
    void reload()
    if (document.visibilityState !== 'visible') return
    if (readTimer.current) window.clearTimeout(readTimer.current)
    readTimer.current = window.setTimeout(() => void markThreadReadClient(circleId, studentId), 1200)
  }, [circleId, studentId, reload])

  useEffect(() => {
    // Live updates: Realtime on the thread itself, and (works everywhere) the "new message"
    // notification the other side's message creates for me.
    const onNotification = (e: Event) => {
      const row = (e as CustomEvent<{ type?: string; data?: { student_id?: string } }>).detail
      if (row?.type === 'message.new' && row.data?.student_id === studentId) arrived()
    }
    window.addEventListener(NOTIFICATION_RECEIVED_EVENT, onNotification)

    let supabase: ReturnType<typeof createClient> | null = null
    let channel: ReturnType<ReturnType<typeof createClient>['channel']> | null = null
    let cancelled = false
    try {
      supabase = createClient()
      const client = supabase
      void authorizeRealtime(client).then(() => {
        if (cancelled) return
        channel = client
          .channel(`student-thread:${studentId}`)
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'student_messages', filter: `student_id=eq.${studentId}` },
            () => arrived(),
          )
          .subscribe()
      })
    } catch {
      // No Supabase client: notifications still keep it fresh.
    }

    return () => {
      cancelled = true
      window.removeEventListener(NOTIFICATION_RECEIVED_EVENT, onNotification)
      if (supabase && channel) void supabase.removeChannel(channel)
      if (readTimer.current) window.clearTimeout(readTimer.current)
    }
  }, [studentId, arrived])

  const onSend = async ({ id, body }: { id: string; body: string }) => {
    const res = await sendMessageAction(circleId, studentId, body, id)
    if (res.ok) void reload()
    return res.ok
  }

  return (
    <ChatThread
      messages={messages.map(toChatMessage)}
      currentUserId={currentUserId}
      canSend
      maxLength={4000}
      firstUnreadId={firstUnreadId}
      onSend={onSend}
      header={
        <p className="flex items-center justify-center gap-1.5 px-6 pt-3 text-center text-meta text-ink-2">
          <LockSimpleIcon aria-hidden="true" className="size-3.5 shrink-0" />
          {t('thread.privateNotice', { student: studentName })}
        </p>
      }
      empty={
        <EmptyState
          icon={ChatsCircleIcon}
          title={t('thread.emptyTitle')}
          body={isStaff ? t('thread.emptyPrivateStaff') : t('thread.emptyPrivate')}
          className="py-16"
        />
      }
    />
  )
}

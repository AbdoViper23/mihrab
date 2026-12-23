'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { ChatsCircleIcon, MegaphoneSimpleIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { CircleType } from '@/core/circles'
import { listCircleMessages, type CircleMessageItem } from '@/core/circle-chat'
import type { CircleReaction } from '@/core/schemas/circle-chat'
import {
  deleteCircleMessageAction,
  sendCircleMessageAction,
  toggleCircleReactionAction,
} from '@/features/circles/actions'
import { markChatReadClient } from '@/features/chat/client-reads'
import { createClient } from '@/lib/supabase/client'
import { authorizeRealtime } from '@/lib/supabase/realtime'
import { EmptyState } from '@/components/social/empty-state'
import { ChatThread, type ChatMessage } from './chat-thread'

function toChatMessage(m: CircleMessageItem): ChatMessage {
  return {
    id: m.id,
    authorId: m.author_id,
    authorName: m.author_name,
    body: m.body,
    createdAt: m.created_at,
    reactions: m.reactions,
    reply: m.reply
      ? { id: m.reply.id, authorId: m.reply.author_id, authorName: m.reply.author_name, body: m.reply.body }
      : null,
  }
}

export interface CircleChatRoomProps {
  circleId: string
  circleType: CircleType
  currentUserId: string
  isStaff: boolean
  canSend: boolean
  initialMessages: CircleMessageItem[]
  firstUnreadId: string | null
  readOnlyFooter?: ReactNode
}

/** A circle's group chat: live (Realtime), optimistic, with reactions and reply quotes. */
export function CircleChatRoom({
  circleId,
  circleType,
  currentUserId,
  isStaff,
  canSend,
  initialMessages,
  firstUnreadId,
  readOnlyFooter,
}: CircleChatRoomProps) {
  const t = useTranslations('chat')
  const [messages, setMessages] = useState(initialMessages)
  const reloadTimer = useRef<number | null>(null)
  const readTimer = useRef<number | null>(null)

  const reload = useCallback(async () => {
    try {
      const fresh = await listCircleMessages(createClient(), circleId, { limit: 100, currentUserId })
      setMessages(fresh)
    } catch {
      // Keep what we have through a network hiccup.
    }
  }, [circleId, currentUserId])

  // Several Realtime events arrive together (message + reactions): reload once.
  const scheduleReload = useCallback(() => {
    if (reloadTimer.current) window.clearTimeout(reloadTimer.current)
    reloadTimer.current = window.setTimeout(() => void reload(), 150)
  }, [reload])

  // While the chat is open and visible, what arrives counts as read.
  const scheduleRead = useCallback(() => {
    if (document.visibilityState !== 'visible') return
    if (readTimer.current) window.clearTimeout(readTimer.current)
    readTimer.current = window.setTimeout(() => void markChatReadClient(circleId), 1200)
  }, [circleId])

  useEffect(() => {
    let supabase: ReturnType<typeof createClient>
    try {
      supabase = createClient()
    } catch {
      return
    }
    let channel: ReturnType<typeof supabase.channel> | null = null
    let cancelled = false
    void authorizeRealtime(supabase).then(() => {
      if (cancelled) return
      channel = supabase
        .channel(`circle-chat:${circleId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'circle_messages', filter: `circle_id=eq.${circleId}` },
          () => {
            scheduleReload()
            scheduleRead()
          },
        )
        .on('postgres_changes', { event: '*', schema: 'public', table: 'circle_message_reactions' }, () =>
          scheduleReload(),
        )
        .subscribe()
    })
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void reload()
        scheduleRead()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      if (channel) void supabase.removeChannel(channel)
      if (reloadTimer.current) window.clearTimeout(reloadTimer.current)
      if (readTimer.current) window.clearTimeout(readTimer.current)
    }
  }, [circleId, reload, scheduleReload, scheduleRead])

  const onSend = async ({ id, body, replyTo }: { id: string; body: string; replyTo: string | null }) => {
    const res = await sendCircleMessageAction({ circle_id: circleId, body, id, reply_to: replyTo })
    if (res.ok) void reload()
    return res.ok
  }

  const onDelete = async (messageId: string) => {
    const res = await deleteCircleMessageAction({ circle_id: circleId, message_id: messageId })
    if (res.ok) setMessages((prev) => prev.filter((m) => m.id !== messageId))
    return res.ok
  }

  const onReact = (messageId: string, reaction: CircleReaction) => {
    let snapshot: CircleMessageItem[] = []
    setMessages((prev) => {
      snapshot = prev
      return prev.map((msg) =>
        msg.id !== messageId
          ? msg
          : {
              ...msg,
              reactions: msg.reactions.map((r) =>
                r.reaction !== reaction
                  ? r
                  : { ...r, reactedByMe: !r.reactedByMe, count: Math.max(0, r.count + (r.reactedByMe ? -1 : 1)) },
              ),
            },
      )
    })
    void toggleCircleReactionAction({ circle_id: circleId, message_id: messageId, reaction }).then((res) => {
      if (!res.ok) {
        setMessages(snapshot)
        toast.error(t('errors.react'))
      }
    })
  }

  const announcements = circleType === 'learning'

  return (
    <ChatThread
      messages={messages.map(toChatMessage)}
      currentUserId={currentUserId}
      canSend={canSend}
      maxLength={2000}
      firstUnreadId={firstUnreadId}
      reactionsEnabled
      repliesEnabled
      canDelete={(m) => m.authorId === currentUserId || isStaff}
      placeholder={announcements ? t('composer.announcePlaceholder') : undefined}
      onSend={onSend}
      onDelete={onDelete}
      onReact={onReact}
      readOnlyFooter={readOnlyFooter}
      empty={
        <EmptyState
          icon={announcements ? MegaphoneSimpleIcon : ChatsCircleIcon}
          title={t('thread.emptyTitle')}
          body={
            !announcements ? t('thread.emptyFriends') : canSend ? t('thread.emptyStaff') : t('thread.emptyMember')
          }
          className="py-16"
        />
      }
    />
  )
}

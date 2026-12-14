'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  ChatsCircleIcon,
  CircleNotchIcon,
  LockSimpleIcon,
  PaperPlaneRightIcon,
  TrashIcon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { CircleType } from '@/core/circles'
import { listCircleMessages, type CircleMessageItem } from '@/core/circle-chat'
import type { CircleReaction } from '@/core/schemas/circle-chat'
import {
  deleteCircleMessageAction,
  sendCircleMessageAction,
  toggleCircleReactionAction,
} from '@/features/circles/actions'
import { createClient } from '@/lib/supabase/client'
import { authorizeRealtime } from '@/lib/supabase/realtime'
import { EmptyState } from '@/components/social/empty-state'
import { cn } from '@/lib/utils'
import { CircleAvatar } from './circle-ui'

export interface CircleChatProps {
  circleId: string
  circleType: CircleType
  canSend: boolean
  currentUserId: string
  isStaff: boolean
  initialMessages: CircleMessageItem[]
}

const noopSubscribe = () => () => {}

function dayKey(iso: string, utc: boolean): string {
  const d = new Date(iso)
  return utc
    ? `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`
    : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function CircleChat({
  circleId,
  circleType,
  canSend,
  currentUserId,
  isStaff,
  initialMessages,
}: CircleChatProps) {
  const t = useTranslations('circles.detail.circleChat')
  const tTime = useTranslations('circles.studentPage')
  const locale = useLocale()
  const [messages, setMessages] = useState<CircleMessageItem[]>(initialMessages)
  const [body, setBody] = useState('')
  const [isSending, startSendTransition] = useTransition()
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const prevCountRef = useRef(initialMessages.length)

  const isClient = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
  const utc = !isClient
  const timeZone = utc ? 'UTC' : undefined

  // Sync if server re-renders with fresher initialMessages
  useEffect(() => {
    setMessages(initialMessages)
  }, [initialMessages])

  const reloadMessages = useCallback(async () => {
    try {
      const supabase = createClient()
      const fresh = await listCircleMessages(supabase, circleId, {
        limit: 50,
        currentUserId,
      })
      setMessages(fresh)
    } catch {
      // Non-fatal: keep existing messages if transient network hiccup occurs
    }
  }, [circleId, currentUserId])

  // Subscribe to Supabase Realtime for live messages and reactions
  useEffect(() => {
    let supabase: ReturnType<typeof createClient>
    try {
      supabase = createClient()
    } catch {
      return
    }
    let channel: ReturnType<typeof supabase.channel> | null = null
    let cancelled = false
    // Subscribe only once Realtime carries the user's token (see authorizeRealtime).
    void authorizeRealtime(supabase).then(() => {
      if (cancelled) return
      channel = supabase
      .channel(`circle-chat:${circleId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'circle_messages',
          filter: `circle_id=eq.${circleId}`,
        },
        () => {
          void reloadMessages()
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'circle_message_reactions',
        },
        () => {
          void reloadMessages()
        },
      )
      .subscribe()
    })

    return () => {
      cancelled = true
      if (channel) void supabase.removeChannel(channel)
    }
  }, [circleId, reloadMessages])

  // Auto-scroll when a new message arrives
  useEffect(() => {
    if (messages.length > prevCountRef.current) {
      endRef.current?.scrollIntoView({ block: 'nearest' })
    }
    prevCountRef.current = messages.length
  }, [messages.length])

  const formatTime = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale, {
        hour: 'numeric',
        minute: '2-digit',
        timeZone,
      }).format(new Date(iso))
    } catch {
      return iso.slice(11, 16)
    }
  }

  const formatDayLabel = (iso: string) => {
    const now = new Date()
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    if (dayKey(iso, utc) === dayKey(now.toISOString(), utc)) return tTime('today')
    if (dayKey(iso, utc) === dayKey(yesterday.toISOString(), utc)) return tTime('yesterday')
    try {
      return new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone,
      }).format(new Date(iso))
    } catch {
      return iso.slice(0, 10)
    }
  }

  const handleSend = () => {
    if (!canSend || !body.trim() || isSending) return
    const textToSend = body.trim()
    startSendTransition(async () => {
      const res = await sendCircleMessageAction({
        circle_id: circleId,
        body: textToSend,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setBody('')
      await reloadMessages()
    })
  }

  const handleDelete = async (messageId: string) => {
    if (deletingId) return
    setDeletingId(messageId)
    try {
      const res = await deleteCircleMessageAction({
        circle_id: circleId,
        message_id: messageId,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setMessages((prev) => prev.filter((m) => m.id !== messageId))
      toast.success(t('deleted'))
    } finally {
      setDeletingId(null)
    }
  }

  const handleToggleReaction = async (messageId: string, reaction: CircleReaction) => {
    // Optimistic update
    let snapshot: CircleMessageItem[] = []
    setMessages((prev) => {
      snapshot = prev
      return prev.map((msg) => {
        if (msg.id !== messageId) return msg
        return {
          ...msg,
          reactions: msg.reactions.map((r) => {
            if (r.reaction !== reaction) return r
            const nextActive = !r.reactedByMe
            return {
              ...r,
              reactedByMe: nextActive,
              count: Math.max(0, r.count + (nextActive ? 1 : -1)),
            }
          }),
        }
      })
    })

    const res = await toggleCircleReactionAction({
      circle_id: circleId,
      message_id: messageId,
      reaction,
    })

    if (!res.ok) {
      setMessages(snapshot)
      toast.error(res.error)
    }
  }

  return (
    <div className="flex flex-col">
      {!canSend && (
        <p className="mx-4 mt-4 flex items-start gap-2 rounded-xl bg-muted p-3 text-start text-small text-ink-2">
          <LockSimpleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{t('readOnlyNotice')}</span>
        </p>
      )}

      {messages.length === 0 ? (
        <EmptyState
          icon={ChatsCircleIcon}
          title={t('emptyTitle')}
          body={
            canSend
              ? circleType === 'friends'
                ? t('emptyFriendsBody')
                : t('emptyLearningStaffBody')
              : t('emptyLearningMemberBody')
          }
        />
      ) : (
        <ol className="flex flex-col gap-1 px-4 pb-4 pt-3" aria-label={t('listLabel')}>
          {messages.map((msg, i) => {
            const prev = messages[i - 1]
            const mine = msg.author_id === currentUserId
            const canDelete = mine || isStaff
            const newDay = !prev || dayKey(prev.created_at, utc) !== dayKey(msg.created_at, utc)

            return (
              <li key={msg.id} className="flex flex-col">
                {newDay && (
                  <p className="py-3 text-center text-meta font-medium text-ink-2">
                    {formatDayLabel(msg.created_at)}
                  </p>
                )}

                <div
                  className={cn(
                    'flex items-start gap-2.5 py-1.5',
                    mine ? 'flex-row-reverse' : 'flex-row',
                  )}
                >
                  {!mine && <CircleAvatar name={msg.author_name} size={32} className="mt-0.5 shrink-0" />}

                  <div
                    className={cn(
                      'flex min-w-0 max-w-[85%] flex-col gap-1 sm:max-w-[30rem]',
                      mine ? 'items-end' : 'items-start',
                    )}
                  >
                    <div className="flex items-center gap-1.5 px-1 text-[11px] text-ink-2">
                      <span className="font-medium text-ink">
                        {mine ? tTime('you') : msg.author_name}
                      </span>
                      <span>·</span>
                      <time dateTime={msg.created_at}>{formatTime(msg.created_at)}</time>
                      {canDelete && (
                        <button
                          type="button"
                          disabled={deletingId === msg.id}
                          onClick={() => void handleDelete(msg.id)}
                          aria-label={t('deleteMessage')}
                          className="ms-1 inline-flex size-5 items-center justify-center rounded text-ink-2 transition-colors hover:bg-muted hover:text-destructive disabled:opacity-40"
                        >
                          {deletingId === msg.id ? (
                            <CircleNotchIcon className="size-3.5 animate-spin" />
                          ) : (
                            <TrashIcon className="size-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    <div
                      className={cn(
                        'max-w-full whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2 text-start text-body leading-normal',
                        mine
                          ? 'rounded-ee-[6px] bg-ink text-on-ink'
                          : 'rounded-es-[6px] bg-fill text-ink',
                      )}
                    >
                      <p dir="auto" className="text-start">
                        {msg.body}
                      </p>
                    </div>

                    {/* Reaction bar */}
                    <div
                      className={cn(
                        'flex flex-wrap items-center gap-1 pt-0.5',
                        mine ? 'justify-end' : 'justify-start',
                      )}
                    >
                      {msg.reactions.map((rx) => (
                        <button
                          key={rx.reaction}
                          type="button"
                          onClick={() => void handleToggleReaction(msg.id, rx.reaction)}
                          aria-pressed={rx.reactedByMe}
                          aria-label={t('reactWith', { emoji: rx.reaction })}
                          className={cn(
                            'inline-flex h-7 items-center gap-1 rounded-full border px-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                            rx.reactedByMe
                              ? 'border-primary bg-primary/10 font-semibold text-primary'
                              : 'border-line bg-background text-ink-2 hover:bg-muted',
                          )}
                        >
                          <span aria-hidden="true">{rx.reaction}</span>
                          {rx.count > 0 && <span className="tabular-nums">{rx.count}</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <div ref={endRef} />

      {canSend && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSend()
          }}
          className="sticky bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-10 flex items-end gap-2 border-t border-line bg-background px-4 py-2.5 md:bottom-0"
        >
          <label htmlFor={`circle-chat-input-${circleId}`} className="sr-only">
            {t('placeholder')}
          </label>
          <textarea
            id={`circle-chat-input-${circleId}`}
            dir="auto"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                window.matchMedia('(pointer: fine)').matches
              ) {
                e.preventDefault()
                handleSend()
              }
            }}
            placeholder={t('placeholder')}
            rows={1}
            maxLength={2000}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-[22px] border border-input bg-field px-4 py-2.5 text-base text-ink [field-sizing:content] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-card focus-visible:outline-none md:text-body"
          />
          <button
            type="submit"
            disabled={isSending || !body.trim()}
            aria-label={isSending ? t('sending') : t('send')}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-on-ink transition-opacity disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {isSending ? (
              <CircleNotchIcon className="size-5 animate-spin" />
            ) : (
              <PaperPlaneRightIcon weight="fill" className="size-5 rtl:-scale-x-100" />
            )}
          </button>
        </form>
      )}
    </div>
  )
}

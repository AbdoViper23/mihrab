'use client'

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ChatsCircleIcon, CircleNotchIcon, LockSimpleIcon, PaperPlaneRightIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { StudentMessageWithAuthor } from '@/core/progress'
import { sendMessageAction } from '@/features/circles/actions'
import { EmptyState } from '@/components/social/empty-state'
import { cn } from '@/lib/utils'
import { CircleAvatar } from './circle-ui'

export interface StudentMessageThreadProps {
  circleId: string
  studentId: string
  studentName: string
  currentUserId: string
  messages: StudentMessageWithAuthor[]
}

const noopSubscribe = () => () => {}

/**
 * Day grouping and times depend on the viewer's time zone, which the server doesn't know.
 * The server render and hydration use UTC (so they match); the client then re-renders in
 * the browser's own zone.
 */
function dayKey(iso: string, utc: boolean): string {
  const d = new Date(iso)
  return utc
    ? `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`
    : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

/** Teacher ↔ parent chat for one student (student_messages), as chat bubbles. */
export function StudentMessageThread({
  circleId,
  studentId,
  studentName,
  currentUserId,
  messages,
}: StudentMessageThreadProps) {
  const router = useRouter()
  const t = useTranslations('circles.studentPage')
  const locale = useLocale()
  const [body, setBody] = useState('')
  const [isPending, startTransition] = useTransition()
  const endRef = useRef<HTMLDivElement>(null)
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false)
  const utc = !isClient
  const timeZone = utc ? 'UTC' : undefined

  // Jump to the newest message when the chat opens and after sending.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [messages.length])

  const time = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(
        new Date(iso),
      )
    } catch {
      return iso.slice(11, 16)
    }
  }

  const dayLabel = (iso: string) => {
    const now = new Date()
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    if (dayKey(iso, utc) === dayKey(now.toISOString(), utc)) return t('today')
    if (dayKey(iso, utc) === dayKey(yesterday.toISOString(), utc)) return t('yesterday')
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

  const send = () => {
    if (!body.trim() || isPending) return
    startTransition(async () => {
      const res = await sendMessageAction(circleId, studentId, body)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setBody('')
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col">
      <p className="flex items-center justify-center gap-1.5 px-6 pt-4 text-center text-meta text-ink-2">
        <LockSimpleIcon aria-hidden="true" className="size-3.5 shrink-0" />
        {t('chatPrivate', { student: studentName })}
      </p>

      {messages.length === 0 ? (
        <EmptyState icon={ChatsCircleIcon} title={t('messagesEmpty')} body={t('messagesEmptyBody')} />
      ) : (
        <ol className="flex flex-col px-4 pb-4 pt-2" aria-label={t('chatWith', { student: studentName })}>
          {messages.map((msg, i) => {
            const prev = messages[i - 1]
            const next = messages[i + 1]
            const mine = msg.author_id === currentUserId
            const newDay = !prev || dayKey(prev.created_at, utc) !== dayKey(msg.created_at, utc)
            const firstOfGroup = newDay || prev?.author_id !== msg.author_id
            const lastOfGroup =
              !next ||
              next.author_id !== msg.author_id ||
              dayKey(next.created_at, utc) !== dayKey(msg.created_at, utc)

            return (
              <li key={msg.id} className="flex flex-col">
                {newDay && (
                  <p className="py-3 text-center text-meta font-medium text-ink-2">{dayLabel(msg.created_at)}</p>
                )}
                <div
                  className={cn(
                    'flex items-end gap-2',
                    mine ? 'justify-end ps-12' : 'pe-12',
                    firstOfGroup ? 'mt-2' : 'mt-0.5',
                  )}
                >
                  {!mine && (
                    <span className="w-7 shrink-0">
                      {lastOfGroup && <CircleAvatar name={msg.author_name} size={28} />}
                    </span>
                  )}
                  <div
                    className={cn(
                      'flex min-w-0 max-w-[30rem] flex-col',
                      mine ? 'items-end' : 'items-start',
                    )}
                  >
                    {!mine && firstOfGroup && (
                      <span className="mb-0.5 px-3 text-meta font-medium text-ink-2">{msg.author_name}</span>
                    )}
                    <div
                      className={cn(
                        'max-w-full whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2 text-start text-body leading-normal',
                        mine ? 'bg-ink text-white' : 'bg-fill text-ink',
                        mine && lastOfGroup && 'rounded-ee-[6px]',
                        !mine && lastOfGroup && 'rounded-es-[6px]',
                      )}
                    >
                      <p dir="auto" className="text-start">
                        {msg.body}
                      </p>
                    </div>
                    {lastOfGroup && (
                      <span className="mt-1 px-1 text-[11px] text-ink-2">
                        {mine ? `${t('you')} · ` : ''}
                        <time dateTime={msg.created_at}>{time(msg.created_at)}</time>
                      </span>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <div ref={endRef} />

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
        className="sticky bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-10 flex items-end gap-2 border-t border-line bg-background px-4 py-2.5 md:bottom-0"
      >
        <label htmlFor={`message-${studentId}`} className="sr-only">
          {t('messagePlaceholder')}
        </label>
        <textarea
          id={`message-${studentId}`}
          dir="auto"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends on devices with a keyboard; Shift+Enter adds a line.
            if (
              e.key === 'Enter' &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing &&
              window.matchMedia('(pointer: fine)').matches
            ) {
              e.preventDefault()
              send()
            }
          }}
          placeholder={t('messagePlaceholder')}
          rows={1}
          maxLength={4000}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-[22px] border border-input bg-[#fafafa] px-4 py-2.5 text-base text-ink [field-sizing:content] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-card focus-visible:outline-none md:text-body"
        />
        <button
          type="submit"
          disabled={isPending || !body.trim()}
          aria-label={isPending ? t('sendingMessage') : t('sendMessage')}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-white transition-opacity disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {isPending ? (
            <CircleNotchIcon className="size-5 animate-spin" />
          ) : (
            <PaperPlaneRightIcon weight="fill" className="size-5 rtl:-scale-x-100" />
          )}
        </button>
      </form>
    </div>
  )
}

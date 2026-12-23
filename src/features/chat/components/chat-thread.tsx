'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  ArrowBendUpLeftIcon,
  ArrowDownIcon,
  ArrowClockwiseIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  PaperPlaneRightIcon,
  TrashIcon,
  WarningCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { groupChatMessages, splitByDay } from '@/core/chat'
import type { CircleReactionSummary } from '@/core/circle-chat'
import { ALLOWED_REACTIONS, type CircleReaction } from '@/core/schemas/circle-chat'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { CircleAvatar } from '@/features/circles/components/circle-ui'
import { cn } from '@/lib/utils'

export interface ChatQuote {
  id: string
  authorId: string
  authorName: string
  body: string
}

export interface ChatMessage {
  id: string
  authorId: string
  authorName: string
  body: string
  createdAt: string
  reactions: CircleReactionSummary[]
  reply: ChatQuote | null
}

type Status = 'sending' | 'sent' | 'failed'
type Pending = ChatMessage & { status: Status }

export interface ChatSendInput {
  id: string
  body: string
  replyTo: string | null
}

export interface ChatThreadProps {
  messages: ChatMessage[]
  currentUserId: string
  canSend: boolean
  maxLength: number
  /** Where the "New messages" divider goes (fixed for this visit). */
  firstUnreadId?: string | null
  reactionsEnabled?: boolean
  repliesEnabled?: boolean
  canDelete?: (message: ChatMessage) => boolean
  placeholder?: string
  onSend: (input: ChatSendInput) => Promise<boolean>
  onDelete?: (id: string) => Promise<boolean>
  onReact?: (id: string, reaction: CircleReaction) => void
  /** Shown above the first message, inside the scroll area (e.g. a privacy note). */
  header?: ReactNode
  empty: ReactNode
  /** Replaces the composer when the user can't post (announcement circles). */
  readOnlyFooter?: ReactNode
}

const noopSubscribe = () => () => {}
const NEAR_BOTTOM_PX = 96

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // Non-secure contexts (http on a LAN): RFC 4122 v4 from getRandomValues.
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * The message list + composer shared by the circle group chat and the teacher–parent thread.
 * - Bubbles grouped by sender (name on the first, tail/avatar/time on the last), sticky days.
 * - Opens at the "New messages" divider, or at the bottom; never yanks you down while you
 *   read history: a "↓ N new" button appears instead.
 * - Optimistic send with a client id: sending → sent, or failed with tap-to-retry.
 * - Tap a bubble for one sheet with everything: reactions, reply, copy, delete.
 */
export function ChatThread({
  messages,
  currentUserId,
  canSend,
  maxLength,
  firstUnreadId,
  reactionsEnabled = false,
  repliesEnabled = false,
  canDelete,
  placeholder,
  onSend,
  onDelete,
  onReact,
  header,
  empty,
  readOnlyFooter,
}: ChatThreadProps) {
  const t = useTranslations('chat')
  const locale = useLocale()
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false)
  // Server render + hydration in UTC (they must match); then the viewer's own zone.
  const timeZone = isClient ? undefined : 'UTC'

  const [pending, setPending] = useState<Pending[]>([])
  const [body, setBody] = useState('')
  const [replyTo, setReplyTo] = useState<ChatQuote | null>(null)
  const [selected, setSelected] = useState<(ChatMessage & { status?: Status }) | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [atBottom, setAtBottom] = useState(true)
  const [newBelow, setNewBelow] = useState(0)
  const [highlightId, setHighlightId] = useState<string | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const atBottomRef = useRef(true)
  const countRef = useRef(0)
  const dividerId = useRef(firstUnreadId ?? null).current

  // Server messages first; then my optimistic ones the server hasn't returned yet.
  const all = useMemo(() => {
    const ids = new Set(messages.map((m) => m.id))
    return [...messages, ...pending.filter((p) => !ids.has(p.id))] as Array<ChatMessage & { status?: Status }>
  }, [messages, pending])

  // Drop optimistic copies once the real message is in.
  useEffect(() => {
    const ids = new Set(messages.map((m) => m.id))
    setPending((prev) => (prev.some((p) => ids.has(p.id)) ? prev.filter((p) => !ids.has(p.id)) : prev))
  }, [messages])

  const dayKeyOf = useCallback(
    (iso: string) => {
      const d = new Date(iso)
      return isClient
        ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
        : `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`
    },
    [isClient],
  )
  const groups = useMemo(() => groupChatMessages(all, dayKeyOf), [all, dayKeyOf])
  const days = useMemo(() => splitByDay(all, dayKeyOf), [all, dayKeyOf])

  const formatTime = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(iso))
    } catch {
      return iso.slice(11, 16)
    }
  }
  const formatDay = (iso: string) => {
    const now = new Date()
    if (dayKeyOf(iso) === dayKeyOf(now.toISOString())) return t('thread.today')
    if (dayKeyOf(iso) === dayKeyOf(new Date(now.getTime() - 86_400_000).toISOString())) return t('thread.yesterday')
    try {
      const sameYear = new Date(iso).getFullYear() === now.getFullYear()
      return new Intl.DateTimeFormat(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        ...(sameYear ? {} : { year: 'numeric' }),
        timeZone,
      }).format(new Date(iso))
    } catch {
      return iso.slice(0, 10)
    }
  }

  const scrollToBottom = useCallback((smooth: boolean) => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' })
  }, [])

  // Open at the "New messages" divider, else at the newest message.
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const divider = dividerId ? el.querySelector<HTMLElement>('[data-unread-divider]') : null
    if (divider) el.scrollTop = Math.max(0, divider.offsetTop - 56)
    else el.scrollTop = el.scrollHeight
    countRef.current = all.length
    // Only on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // New messages: follow them if I'm at the bottom (or it's mine), else count them.
  useEffect(() => {
    const added = all.length - countRef.current
    countRef.current = all.length
    if (added <= 0) return
    const last = all[all.length - 1]
    if (atBottomRef.current || last?.authorId === currentUserId) {
      requestAnimationFrame(() => scrollToBottom(true))
    } else {
      setNewBelow((n) => n + added)
    }
  }, [all, currentUserId, scrollToBottom])

  const onScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX
    atBottomRef.current = near
    if (near !== atBottom) setAtBottom(near)
    if (near && newBelow) setNewBelow(0)
  }

  const jumpToMessage = (id: string) => {
    const el = scrollRef.current?.querySelector<HTMLElement>(`[data-message-id="${id}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    setHighlightId(id)
    window.setTimeout(() => setHighlightId((cur) => (cur === id ? null : cur)), 1600)
  }

  // ---- sending -------------------------------------------------------------------------------
  const deliver = async (msg: Pending) => {
    setPending((prev) => prev.map((p) => (p.id === msg.id ? { ...p, status: 'sending' } : p)))
    const ok = await onSend({ id: msg.id, body: msg.body, replyTo: msg.reply?.id ?? null })
    setPending((prev) => prev.map((p) => (p.id === msg.id ? { ...p, status: ok ? 'sent' : 'failed' } : p)))
  }

  const send = () => {
    const text = body.trim()
    if (!canSend || !text) return
    const msg: Pending = {
      id: newId(),
      authorId: currentUserId,
      authorName: t('thread.you'),
      body: text,
      createdAt: new Date().toISOString(),
      reactions: [],
      reply: replyTo,
      status: 'sending',
    }
    setPending((prev) => [...prev, msg])
    setBody('')
    setReplyTo(null)
    inputRef.current?.focus()
    void deliver(msg)
  }

  // ---- the message sheet ---------------------------------------------------------------------
  const openSheet = (msg: ChatMessage & { status?: Status }) => {
    setConfirmDelete(false)
    setSelected(msg)
  }
  const closeSheet = () => setSelected(null)

  const selectedIsPending = Boolean(selected?.status && selected.status !== 'sent')
  const selectedIsFailed = selected?.status === 'failed'

  const copySelected = async () => {
    if (!selected) return
    try {
      await navigator.clipboard.writeText(selected.body)
      toast.success(t('actions.copied'))
    } catch {
      // Clipboard blocked: nothing useful to say.
    }
    closeSheet()
  }

  const replyToSelected = () => {
    if (!selected) return
    setReplyTo({ id: selected.id, authorId: selected.authorId, authorName: selected.authorName, body: selected.body })
    closeSheet()
    window.setTimeout(() => inputRef.current?.focus(), 50)
  }

  const deleteSelected = async () => {
    if (!selected || !onDelete) return
    const id = selected.id
    closeSheet()
    const ok = await onDelete(id)
    if (ok) toast.success(t('actions.deleted'))
    else toast.error(t('errors.delete'))
  }

  const nameFor = (q: ChatQuote) => (q.authorId === currentUserId ? t('thread.you') : q.authorName)

  // ---- render --------------------------------------------------------------------------------
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          {header}
          {all.length === 0 ? (
            empty
          ) : (
            <div role="log" aria-live="polite" aria-label={t('thread.listLabel')} className="px-3 pb-4">
              {days.map((day) => (
                <section key={day.key} aria-label={formatDay(day.first.createdAt)}>
                  <div className="pointer-events-none sticky top-0 z-10 flex justify-center py-2">
                    <span className="rounded-full bg-background/90 px-3 py-1 text-meta font-medium text-ink-2 shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-line backdrop-blur">
                      {formatDay(day.first.createdAt)}
                    </span>
                  </div>

                  {day.items.map(({ msg, index }) => {
                    const { firstOfGroup, lastOfGroup } = groups[index]
                    const mine = msg.authorId === currentUserId
                    const status = msg.status
                    const shown = msg.reactions.filter((r) => r.count > 0)
                    return (
                      <div key={msg.id}>
                        {msg.id === dividerId && (
                          <div data-unread-divider className="my-3 flex items-center gap-3" role="separator">
                            <span className="h-px flex-1 bg-gold/70" />
                            <span className="text-meta font-semibold text-ink">{t('thread.newMessages')}</span>
                            <span className="h-px flex-1 bg-gold/70" />
                          </div>
                        )}
                        <div
                          data-message-id={msg.id}
                          className={cn(
                            'flex items-end gap-2',
                            mine ? 'justify-end ps-10' : 'pe-10',
                            firstOfGroup ? 'mt-3' : 'mt-0.5',
                          )}
                        >
                          {!mine && (
                            <span className="w-8 shrink-0" aria-hidden="true">
                              {lastOfGroup && <CircleAvatar name={msg.authorName} size={32} />}
                            </span>
                          )}
                          <div className={cn('flex min-w-0 max-w-[min(100%,32rem)] flex-col', mine ? 'items-end' : 'items-start')}>
                            {!mine && firstOfGroup && (
                              <span className="mb-1 px-3 text-meta font-semibold text-ink-2">
                                <bdi>{msg.authorName}</bdi>
                              </span>
                            )}

                            <div
                              className={cn(
                                'max-w-full overflow-hidden rounded-[20px] transition-[box-shadow,opacity] duration-300',
                                mine ? 'bg-ink text-on-ink' : 'bg-fill text-ink',
                                mine ? 'rounded-ee-[6px]' : 'rounded-es-[6px]',
                                mine && !firstOfGroup && 'rounded-se-[6px]',
                                !mine && !firstOfGroup && 'rounded-ss-[6px]',
                                status === 'sending' && 'opacity-70',
                                status === 'failed' && 'ring-2 ring-destructive/60',
                                highlightId === msg.id && 'ring-4 ring-gold',
                              )}
                            >
                              {msg.reply && (
                                <button
                                  type="button"
                                  onClick={() => jumpToMessage(msg.reply!.id)}
                                  aria-label={t('thread.showOriginal')}
                                  className={cn(
                                    'mx-1.5 mt-1.5 block w-[calc(100%-0.75rem)] rounded-[14px] border-s-[3px] border-gold px-3 py-1.5 text-start',
                                    mine ? 'bg-white/10' : 'bg-background/70',
                                  )}
                                >
                                  <span className="block text-meta font-semibold">
                                    <bdi>{nameFor(msg.reply)}</bdi>
                                  </span>
                                  <span dir="auto" className="line-clamp-2 block text-small opacity-80">
                                    {msg.reply.body}
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openSheet(msg)}
                                aria-haspopup="dialog"
                                className="block w-full px-3.5 py-2 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold"
                              >
                                <span className="sr-only">
                                  {mine ? t('thread.you') : msg.authorName}, {formatTime(msg.createdAt)}:{' '}
                                </span>
                                <span dir="auto" className="block whitespace-pre-wrap break-words text-start text-body leading-normal">
                                  {msg.body}
                                </span>
                              </button>
                            </div>

                            {shown.length > 0 && (
                              <div className={cn('-mt-1.5 flex flex-wrap gap-1 px-2', mine ? 'justify-end' : 'justify-start')}>
                                {shown.map((rx) => (
                                  <button
                                    key={rx.reaction}
                                    type="button"
                                    disabled={!onReact || Boolean(status)}
                                    onClick={() => onReact?.(msg.id, rx.reaction)}
                                    aria-pressed={rx.reactedByMe}
                                    aria-label={t('actions.reactWith', { emoji: rx.reaction })}
                                    className={cn(
                                      'relative inline-flex h-7 items-center gap-1 rounded-full border bg-background px-2 text-xs shadow-sm transition-colors',
                                      rx.reactedByMe ? 'border-gold font-semibold text-ink' : 'border-line text-ink-2',
                                    )}
                                  >
                                    <span aria-hidden="true">{rx.reaction}</span>
                                    {rx.count > 1 && <span className="tabular-nums">{rx.count}</span>}
                                  </button>
                                ))}
                              </div>
                            )}

                            {status === 'failed' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const p = pending.find((x) => x.id === msg.id)
                                  if (p) void deliver(p)
                                }}
                                className="mt-1 inline-flex min-h-8 items-center gap-1 px-1 text-meta font-medium text-destructive"
                              >
                                <WarningCircleIcon aria-hidden="true" className="size-4" weight="fill" />
                                {t('thread.failed')}
                              </button>
                            ) : (
                              (lastOfGroup || status === 'sending') && (
                                <span className="mt-1 inline-flex items-center gap-1 px-1 text-[11px] text-ink-2">
                                  <time dateTime={msg.createdAt}>{formatTime(msg.createdAt)}</time>
                                  {mine && status === 'sending' && (
                                    <ClockIcon aria-label={t('thread.sending')} role="img" className="size-3.5" />
                                  )}
                                  {mine && status !== 'sending' && (
                                    <CheckIcon aria-label={t('thread.sent')} role="img" className="size-3.5" />
                                  )}
                                </span>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </section>
              ))}
            </div>
          )}
        </div>

        {!atBottom && all.length > 0 && (
          <button
            type="button"
            onClick={() => {
              scrollToBottom(true)
              setNewBelow(0)
            }}
            aria-label={newBelow ? t('thread.newBelow', { count: newBelow }) : t('thread.jumpToLatest')}
            className="absolute bottom-3 end-3 z-20 inline-flex h-11 items-center gap-1.5 rounded-full bg-background px-3.5 text-small font-semibold text-ink shadow-lg ring-1 ring-line"
          >
            <ArrowDownIcon aria-hidden="true" className="size-5" />
            {newBelow > 0 && <span className="tabular-nums">{newBelow > 99 ? '99+' : newBelow}</span>}
          </button>
        )}
      </div>

      {canSend ? (
        <div className="shrink-0 border-t border-line bg-background px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
          {replyTo && (
            <div className="mb-2 flex items-center gap-2 rounded-xl border-s-[3px] border-gold bg-fill py-1.5 pe-1 ps-3">
              <ArrowBendUpLeftIcon aria-hidden="true" className="size-4 shrink-0 text-ink-2 rtl:-scale-x-100" />
              <div className="min-w-0 flex-1 text-start">
                <p className="text-meta font-semibold text-ink">
                  {t('composer.replyingTo', { name: nameFor(replyTo) })}
                </p>
                <p dir="auto" className="truncate text-start text-small text-ink-2">
                  {replyTo.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                aria-label={t('composer.cancelReply')}
                className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-muted"
              >
                <XIcon className="size-5" />
              </button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              send()
            }}
            className="flex items-end gap-2"
          >
            <label htmlFor="chat-composer" className="sr-only">
              {placeholder ?? t('composer.placeholder')}
            </label>
            <textarea
              ref={inputRef}
              id="chat-composer"
              dir="auto"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends where there's a real keyboard; on phones it's a new line.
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
              placeholder={placeholder ?? t('composer.placeholder')}
              rows={1}
              maxLength={maxLength}
              enterKeyHint="send"
              className="max-h-36 min-h-12 flex-1 resize-none rounded-[24px] border border-input bg-field px-4 py-3 text-base leading-snug text-ink [field-sizing:content] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-card focus-visible:outline-none"
            />
            <button
              type="submit"
              // Keep the keyboard open: don't move focus off the textarea on tap.
              onMouseDown={(e) => e.preventDefault()}
              disabled={!body.trim()}
              aria-label={t('composer.send')}
              className={cn(
                'grid size-12 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                body.trim() ? 'bg-ink text-on-ink' : 'bg-fill text-ink-2',
              )}
            >
              <PaperPlaneRightIcon weight="fill" className="size-[22px] rtl:-scale-x-100" />
            </button>
          </form>
        </div>
      ) : (
        readOnlyFooter
      )}

      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && closeSheet()}>
        <SheetContent
          side="bottom"
          className="mx-auto max-w-xl gap-0 rounded-t-[24px] p-0 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <div aria-hidden="true" className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line" />
          <SheetTitle className="sr-only">{t('thread.options')}</SheetTitle>
          {selected && (
            <>
              <div className="px-5 pb-3 pe-12 pt-3 text-start">
                <p className="text-meta font-semibold text-ink-2">
                  <bdi>{selected.authorId === currentUserId ? t('thread.you') : selected.authorName}</bdi>
                  {' · '}
                  {formatTime(selected.createdAt)}
                </p>
                <p dir="auto" className="mt-0.5 line-clamp-3 text-start text-body text-ink">
                  {selected.body}
                </p>
              </div>

              {confirmDelete ? (
                <div className="grid gap-2 border-t border-line px-5 pt-4">
                  <p className="text-start text-name font-semibold text-ink">{t('actions.deleteTitle')}</p>
                  <button
                    type="button"
                    onClick={() => void deleteSelected()}
                    className="h-12 rounded-xl bg-destructive text-name font-semibold text-white"
                  >
                    {t('actions.deleteConfirm')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="h-12 rounded-xl border border-line text-name font-semibold text-ink"
                  >
                    {t('actions.cancel')}
                  </button>
                </div>
              ) : (
                <>
                  {reactionsEnabled && onReact && !selectedIsPending && (
                    <div className="flex justify-around border-t border-line px-4 py-3" role="group" aria-label={t('actions.react')}>
                      {ALLOWED_REACTIONS.map((emoji) => {
                        const active = selected.reactions.find((r) => r.reaction === emoji)?.reactedByMe ?? false
                        return (
                          <button
                            key={emoji}
                            type="button"
                            aria-pressed={active}
                            aria-label={t('actions.reactWith', { emoji })}
                            onClick={() => {
                              onReact(selected.id, emoji)
                              closeSheet()
                            }}
                            className={cn(
                              'grid size-14 place-items-center rounded-full text-[28px] transition-transform active:scale-90',
                              active ? 'bg-gold/25 ring-2 ring-gold' : 'bg-fill',
                            )}
                          >
                            <span aria-hidden="true">{emoji}</span>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  <ul className="border-t border-line py-1">
                    {selectedIsFailed && (
                      <SheetAction
                        icon={<ArrowClockwiseIcon className="size-6" />}
                        label={t('actions.retry')}
                        onClick={() => {
                          const p = pending.find((x) => x.id === selected.id)
                          closeSheet()
                          if (p) void deliver(p)
                        }}
                      />
                    )}
                    {repliesEnabled && canSend && !selectedIsPending && (
                      <SheetAction
                        icon={<ArrowBendUpLeftIcon className="size-6 rtl:-scale-x-100" />}
                        label={t('actions.reply')}
                        onClick={replyToSelected}
                      />
                    )}
                    <SheetAction icon={<CopyIcon className="size-6" />} label={t('actions.copy')} onClick={() => void copySelected()} />
                    {selectedIsFailed ? (
                      <SheetAction
                        icon={<TrashIcon className="size-6" />}
                        label={t('actions.discard')}
                        destructive
                        onClick={() => {
                          setPending((prev) => prev.filter((p) => p.id !== selected.id))
                          closeSheet()
                        }}
                      />
                    ) : (
                      !selectedIsPending &&
                      onDelete &&
                      canDelete?.(selected) && (
                        <SheetAction
                          icon={<TrashIcon className="size-6" />}
                          label={t('actions.delete')}
                          destructive
                          onClick={() => setConfirmDelete(true)}
                        />
                      )
                    )}
                  </ul>
                </>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function SheetAction({
  icon,
  label,
  onClick,
  destructive,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  destructive?: boolean
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'flex h-14 w-full items-center gap-4 px-5 text-start text-name font-medium transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none',
          destructive ? 'text-destructive' : 'text-ink',
        )}
      >
        <span aria-hidden="true">{icon}</span>
        {label}
      </button>
    </li>
  )
}

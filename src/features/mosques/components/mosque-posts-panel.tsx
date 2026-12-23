'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowSquareOutIcon, CalendarBlankIcon, MegaphoneIcon, TrashIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { PostRow } from '@/core/mosques'
import { safeTimeZone, zonedLocalToIso } from '@/core/schedule'
import { createPostAction, deletePostAction } from '@/features/mosques/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

interface MosquePostsPanelProps {
  mosqueId: string
  mosqueSlug: string
  mosqueTimezone: string
  posts: PostRow[]
}

export function MosquePostsPanel({
  mosqueId,
  mosqueSlug,
  mosqueTimezone,
  posts,
}: MosquePostsPanelProps) {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations('mosques')
  const [isPending, startTransition] = useTransition()

  const [kind, setKind] = useState<'announcement' | 'event'>('announcement')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')

  function handlePublish(e: React.FormEvent) {
    e.preventDefault()

    // datetime-local values are wall-clock times at the mosque: convert them to
    // real instants here so the server never guesses the timezone.
    const startsIso =
      kind === 'event' && startsAt ? zonedLocalToIso(startsAt, mosqueTimezone) : null
    const endsIso = kind === 'event' && endsAt ? zonedLocalToIso(endsAt, mosqueTimezone) : null

    startTransition(async () => {
      const res = await createPostAction(mosqueId, mosqueSlug, {
        kind,
        title,
        body,
        starts_at: startsIso ?? undefined,
        ends_at: endsIso ?? undefined,
      })

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      toast.success(t('manage.posts.published'))
      setTitle('')
      setBody('')
      setStartsAt('')
      setEndsAt('')
      router.refresh()
    })
  }

  function handleDelete(postId: string) {
    startTransition(async () => {
      const res = await deletePostAction(postId, mosqueId, mosqueSlug)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('manage.posts.deleted'))
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="border-b border-line last:border-b-0">
        <div className="flex flex-col gap-1 py-4 text-start">
          <h3 className="text-heading font-semibold leading-snug text-ink flex items-center gap-2">
            <MegaphoneIcon className="size-5 text-primary" />
            <span>{t('manage.posts.newPost')}</span>
          </h3>
          <p className="text-small text-ink-2">{t('manage.posts.description')}</p>
        </div>
        <div className="pb-5">
          <form onSubmit={handlePublish} className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>{t('manage.posts.kindLabel')}</Label>
                <Select
                  value={kind}
                  onValueChange={(v) => setKind(v as 'announcement' | 'event')}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="announcement">{t('postKind.announcement')}</SelectItem>
                    <SelectItem value="event">{t('postKind.event')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="post-title">{t('manage.posts.titleLabel')} *</Label>
                <Input
                  id="post-title"
                  required
                  minLength={2}
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('manage.posts.titlePlaceholder')}
                />
              </div>
            </div>

            {kind === 'event' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="post-starts-at">{t('manage.posts.startsAtLabel')} *</Label>
                  <Input
                    id="post-starts-at"
                    type="datetime-local"
                    required
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="post-ends-at">{t('manage.posts.endsAtLabel')}</Label>
                  <Input
                    id="post-ends-at"
                    type="datetime-local"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                  />
                </div>
                <p className="text-xs text-muted-foreground sm:col-span-2">
                  {t('manage.posts.timesInMosqueTz', { tz: safeTimeZone(mosqueTimezone) })}
                </p>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="post-body">{t('manage.posts.bodyLabel')}</Label>
              <Textarea
                id="post-body"
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={t('manage.posts.bodyPlaceholder')}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isPending}>
                {isPending ? t('manage.posts.publishing') : t('manage.posts.publish')}
              </Button>
            </div>
          </form>
        </div>
      </section>

      <div className="flex flex-col gap-3">
        <h3 className="text-base font-semibold text-foreground">{t('manage.posts.title')}</h3>
        {posts.length === 0 ? (
          <section className="border-b border-line last:border-b-0">
            <div className="py-6 text-muted-foreground">
              {t('manage.posts.empty')}
            </div>
          </section>
        ) : (
          posts.map((post) => {
            const withTime = post.kind === 'event' && Boolean(post.starts_at)
            const dateText = new Intl.DateTimeFormat(locale, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
              timeZone: safeTimeZone(mosqueTimezone),
            }).format(new Date(post.starts_at ?? post.created_at))

            return (
              <section key={post.id} className="border-b border-line last:border-b-0">
                <div className="flex flex-col py-4 text-start gap-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={post.kind === 'event' ? 'accent' : 'secondary'}>
                          {t(`postKind.${post.kind}`)}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <CalendarBlankIcon className="size-3.5" />
                          <span>{dateText}</span>
                        </span>
                      </div>
                      <h3 className="text-heading font-semibold leading-snug text-ink">{post.title}</h3>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/mosques/${mosqueSlug}#post-${post.id}`}>
                          <ArrowSquareOutIcon className="size-3.5" />
                          <span>{t('manage.posts.viewAnchor')}</span>
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleDelete(post.id)}
                        className="text-destructive hover:text-destructive"
                      >
                        <TrashIcon className="size-3.5" />
                        <span>{t('manage.posts.deleteButton')}</span>
                      </Button>
                    </div>
                  </div>
                </div>
                {post.body && (
                  <div className="pb-5 whitespace-pre-line text-muted-foreground">
                    {post.body}
                  </div>
                )}
              </section>
            )
          })
        )}
      </div>
    </div>
  )
}

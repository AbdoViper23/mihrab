'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Calendar, ExternalLink, Megaphone, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { PostRow } from '@/core/mosques'
import { safeTimeZone, zonedLocalToIso } from '@/core/schedule'
import { createPostAction, deletePostAction } from '@/features/mosques/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
      <Card>
        <CardHeader className="text-start">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Megaphone className="size-5 text-primary" />
            <span>{t('manage.posts.newPost')}</span>
          </CardTitle>
          <CardDescription>{t('manage.posts.description')}</CardDescription>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h3 className="text-base font-semibold text-foreground">{t('manage.posts.title')}</h3>
        {posts.length === 0 ? (
          <Card>
            <CardContent className="py-6 text-sm text-muted-foreground">
              {t('manage.posts.empty')}
            </CardContent>
          </Card>
        ) : (
          posts.map((post) => {
            const dateText = new Intl.DateTimeFormat(locale, {
              dateStyle: 'medium',
              timeStyle: post.kind === 'event' && post.starts_at ? 'short' : undefined,
              timeZone: safeTimeZone(mosqueTimezone),
            }).format(new Date(post.starts_at ?? post.created_at))

            return (
              <Card key={post.id}>
                <CardHeader className="gap-2 pb-3 text-start">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={post.kind === 'event' ? 'accent' : 'secondary'}>
                          {t(`postKind.${post.kind}`)}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="size-3.5" />
                          <span>{dateText}</span>
                        </span>
                      </div>
                      <CardTitle className="text-base">{post.title}</CardTitle>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/mosques/${mosqueSlug}#post-${post.id}`}>
                          <ExternalLink className="size-3.5" />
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
                        <Trash2 className="size-3.5" />
                        <span>{t('manage.posts.deleteButton')}</span>
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                {post.body && (
                  <CardContent className="pt-0 text-sm whitespace-pre-line text-muted-foreground">
                    {post.body}
                  </CardContent>
                )}
              </Card>
            )
          })
        )}
      </div>
    </div>
  )
}

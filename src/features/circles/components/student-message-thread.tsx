'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Loader2, MessageSquare, Send } from 'lucide-react'
import { toast } from 'sonner'
import type { StudentMessageWithAuthor } from '@/core/progress'
import { sendMessageAction } from '@/features/circles/actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'

export interface StudentMessageThreadProps {
  circleId: string
  studentId: string
  currentUserId: string
  messages: StudentMessageWithAuthor[]
}

export function StudentMessageThread({
  circleId,
  studentId,
  currentUserId,
  messages,
}: StudentMessageThreadProps) {
  const router = useRouter()
  const t = useTranslations('circles.studentPage')
  const locale = useLocale()
  const [body, setBody] = useState('')
  const [isPending, startTransition] = useTransition()

  const formatTimestamp = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso))
    } catch {
      return iso.slice(0, 16)
    }
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!body.trim()) return

    startTransition(async () => {
      const res = await sendMessageAction(circleId, studentId, body)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setBody('')
      toast.success(t('messageSent'))
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader className="text-start">
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageSquare className="size-4 text-primary" />
          <span>{t('messagesTitle')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {messages.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            {t('messagesEmpty')}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {messages.map((msg) => {
              const isMine = msg.author_id === currentUserId
              return (
                <li
                  key={msg.id}
                  className={`flex flex-col gap-1 rounded-xl border p-3 text-start ${
                    isMine
                      ? 'ms-6 border-primary/30 bg-primary/5'
                      : 'me-6 bg-muted/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {isMine ? t('you') : msg.author_name}
                    </span>
                    <span>{formatTimestamp(msg.created_at)}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-foreground">{msg.body}</p>
                </li>
              )
            })}
          </ul>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-2 border-t pt-3">
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t('messagePlaceholder')}
            rows={2}
            maxLength={4000}
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={isPending || !body.trim()}
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4 rtl:rotate-180" />
              )}
              <span>{isPending ? t('sendingMessage') : t('sendMessage')}</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

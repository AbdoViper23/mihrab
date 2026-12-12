'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { BookOpen, Loader2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { createCircleAction } from '@/features/circles/actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

export interface AdminMosqueOption {
  id: string
  name: string
}

export interface NewCircleFormProps {
  managedMosques: AdminMosqueOption[]
}

export function NewCircleForm({ managedMosques }: NewCircleFormProps) {
  const router = useRouter()
  const t = useTranslations('circles.new')
  const [isPending, startTransition] = useTransition()

  const [type, setType] = useState<'learning' | 'friends'>('learning')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [mosqueId, setMosqueId] = useState<string>('none')
  const [listed, setListed] = useState(false)

  const [attendance, setAttendance] = useState(true)
  const [progress, setProgress] = useState(true)
  const [grades, setGrades] = useState(false)
  const [parentNotes, setParentNotes] = useState(true)

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    startTransition(async () => {
      const result = await createCircleAction({
        type,
        name,
        description: description.trim() || null,
        mosque_id: mosqueId === 'none' ? null : mosqueId,
        listed: mosqueId !== 'none' && listed,
        settings:
          type === 'learning'
            ? {
                attendance,
                progress,
                grades,
                parent_notes: parentNotes,
              }
            : undefined,
      })

      if (!result.ok) {
        toast.error(result.error)
        return
      }

      toast.success(t('created'))
      router.push(`/circles/${result.data.id}`)
      router.refresh()
    })
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {/* Circle type */}
          <div className="flex flex-col gap-2 text-start">
            <Label>{t('fields.type')}</Label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setType('learning')}
                className={`flex flex-col gap-1.5 rounded-xl border p-4 text-start transition-colors ${
                  type === 'learning'
                    ? 'border-primary bg-primary/5'
                    : 'border-border hover:border-primary/40'
                }`}
              >
                <div className="flex items-center gap-2 font-medium text-foreground">
                  <BookOpen className="size-4 text-primary" />
                  <span>{t('fields.typeLearning')}</span>
                </div>
                <p className="text-xs text-muted-foreground">{t('fields.typeLearningHint')}</p>
              </button>

              <button
                type="button"
                onClick={() => setType('friends')}
                className={`flex flex-col gap-1.5 rounded-xl border p-4 text-start transition-colors ${
                  type === 'friends'
                    ? 'border-primary bg-primary/5'
                    : 'border-border hover:border-primary/40'
                }`}
              >
                <div className="flex items-center gap-2 font-medium text-foreground">
                  <Users className="size-4 text-primary" />
                  <span>{t('fields.typeFriends')}</span>
                </div>
                <p className="text-xs text-muted-foreground">{t('fields.typeFriendsHint')}</p>
              </button>
            </div>
          </div>

          {/* Name */}
          <div className="flex flex-col gap-2 text-start">
            <Label htmlFor="circle-name">{t('fields.name')}</Label>
            <Input
              id="circle-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('fields.namePlaceholder')}
              required
              minLength={2}
              maxLength={120}
            />
          </div>

          {/* Description */}
          <div className="flex flex-col gap-2 text-start">
            <Label htmlFor="circle-description">{t('fields.description')}</Label>
            <Textarea
              id="circle-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('fields.descriptionPlaceholder')}
              rows={3}
              maxLength={1000}
            />
          </div>

          {/* Optional link to managed mosque */}
          {managedMosques.length > 0 && (
            <div className="flex flex-col gap-4 rounded-xl border bg-muted/30 p-4 text-start">
              <div className="flex flex-col gap-2">
                <Label htmlFor="circle-mosque">{t('fields.mosque')}</Label>
                <Select
                  value={mosqueId}
                  onValueChange={(value) => {
                    setMosqueId(value)
                    if (value === 'none') setListed(false)
                  }}
                >
                  <SelectTrigger id="circle-mosque">
                    <SelectValue placeholder={t('fields.mosqueNone')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('fields.mosqueNone')}</SelectItem>
                    {managedMosques.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {mosqueId !== 'none' && (
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-col gap-0.5">
                    <Label htmlFor="circle-listed" className="cursor-pointer">
                      {t('fields.listed')}
                    </Label>
                    <p className="text-xs text-muted-foreground">{t('fields.listedHint')}</p>
                  </div>
                  <Switch
                    id="circle-listed"
                    checked={listed}
                    onCheckedChange={setListed}
                  />
                </div>
              )}
            </div>
          )}

          {/* Learning settings */}
          {type === 'learning' && (
            <div className="flex flex-col gap-4 rounded-xl border p-4 text-start">
              <h2 className="text-sm font-semibold text-foreground">
                {t('fields.settingsTitle')}
              </h2>

              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor="setting-attendance" className="cursor-pointer">
                    {t('fields.attendance')}
                  </Label>
                  <p className="text-xs text-muted-foreground">{t('fields.attendanceHint')}</p>
                </div>
                <Switch
                  id="setting-attendance"
                  checked={attendance}
                  onCheckedChange={setAttendance}
                />
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor="setting-progress" className="cursor-pointer">
                    {t('fields.progress')}
                  </Label>
                  <p className="text-xs text-muted-foreground">{t('fields.progressHint')}</p>
                </div>
                <Switch
                  id="setting-progress"
                  checked={progress}
                  onCheckedChange={setProgress}
                />
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor="setting-grades" className="cursor-pointer">
                    {t('fields.grades')}
                  </Label>
                  <p className="text-xs text-muted-foreground">{t('fields.gradesHint')}</p>
                </div>
                <Switch id="setting-grades" checked={grades} onCheckedChange={setGrades} />
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor="setting-parent-notes" className="cursor-pointer">
                    {t('fields.parentNotes')}
                  </Label>
                  <p className="text-xs text-muted-foreground">{t('fields.parentNotesHint')}</p>
                </div>
                <Switch
                  id="setting-parent-notes"
                  checked={parentNotes}
                  onCheckedChange={setParentNotes}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <Button type="submit" disabled={isPending || name.trim().length < 2}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              <span>{isPending ? t('submitting') : t('submit')}</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

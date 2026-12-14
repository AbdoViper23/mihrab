'use client'

import { useId, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  BookOpenTextIcon,
  CalendarCheckIcon,
  ChatsCircleIcon,
  CircleNotchIcon,
  ExamIcon,
  FireIcon,
  TrashIcon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { deleteCircleAction, updateCircleAction } from '@/features/circles/actions'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { SettingRow } from './setting-row'

export interface EditCircleInitial {
  name: string
  description: string
  attendance: boolean
  progress: boolean
  grades: boolean
  parentNotes: boolean
  chat: boolean
  heatmap: boolean
  heatmapGoal: string
}

export interface EditCircleFormProps {
  circleId: string
  type: 'learning' | 'friends'
  /** Only the owner may delete the circle (RLS enforces it too). */
  canDelete: boolean
  initial: EditCircleInitial
}

export function EditCircleForm({ circleId, type, canDelete, initial }: EditCircleFormProps) {
  const t = useTranslations('circles')
  const router = useRouter()
  const uid = useId()
  const [isPending, startTransition] = useTransition()

  const [name, setName] = useState(initial.name)
  const [description, setDescription] = useState(initial.description)
  const [attendance, setAttendance] = useState(initial.attendance)
  const [progress, setProgress] = useState(initial.progress)
  const [grades, setGrades] = useState(initial.grades)
  const [parentNotes, setParentNotes] = useState(initial.parentNotes)
  const [chat, setChat] = useState(initial.chat)
  const [heatmap, setHeatmap] = useState(initial.heatmap)
  const [heatmapGoal, setHeatmapGoal] = useState(initial.heatmapGoal)
  const [confirmOpen, setConfirmOpen] = useState(false)

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const heatmapSettings = { heatmap, heatmap_goal: heatmap ? heatmapGoal.trim() || null : null }
    const common = { name, description }
    startTransition(async () => {
      const res = await updateCircleAction(
        circleId,
        type === 'learning'
          ? {
              ...common,
              type,
              settings: {
                attendance,
                progress,
                grades,
                parent_notes: parentNotes,
                ...heatmapSettings,
              },
            }
          : { ...common, type, settings: { chat, ...heatmapSettings } },
      )
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('edit.saved'))
      router.push(`/circles/${circleId}`)
      router.refresh()
    })
  }

  function handleDelete() {
    startTransition(async () => {
      const res = await deleteCircleAction(circleId)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setConfirmOpen(false)
      toast.success(t('edit.deleted'))
      router.replace('/circles')
      router.refresh()
    })
  }

  return (
    <div className="pb-10">
      <form onSubmit={handleSave}>
        {/* Details */}
        <section aria-labelledby={`${uid}-details`} className="px-4">
          <h2 id={`${uid}-details`} className="pb-3 pt-6 text-heading font-semibold text-ink">
            {t('new.detailsTitle')}
          </h2>
          <div className="flex flex-col gap-4">
            <p className="text-start text-small text-ink-2">
              {t('edit.typeNote', { type: t(`types.${type}`) })}
            </p>
            <div className="flex flex-col gap-1.5 text-start">
              <label htmlFor={`${uid}-name`} className="text-small font-medium text-ink">
                {t('new.fields.name')}
              </label>
              <Input
                id={`${uid}-name`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={120}
                autoComplete="off"
              />
            </div>
            <div className="flex flex-col gap-1.5 text-start">
              <label htmlFor={`${uid}-description`} className="text-small font-medium text-ink">
                {t('new.fields.description')}
              </label>
              <Textarea
                id={`${uid}-description`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('new.fields.descriptionPlaceholder')}
                rows={3}
                maxLength={1000}
              />
            </div>
          </div>
        </section>

        {/* Settings */}
        <section aria-labelledby={`${uid}-settings`} className="px-4">
          <h2 id={`${uid}-settings`} className="pb-1 pt-7 text-heading font-semibold text-ink">
            {t(type === 'learning' ? 'new.settingsTitleLearning' : 'new.settingsTitleFriends')}
          </h2>
          {type === 'learning' ? (
            <div>
              <SettingRow
                id={`${uid}-attendance`}
                icon={CalendarCheckIcon}
                label={t('features.attendance')}
                hint={t('new.settings.attendanceHint')}
                checked={attendance}
                onCheckedChange={setAttendance}
              />
              <SettingRow
                id={`${uid}-progress`}
                icon={BookOpenTextIcon}
                label={t('features.progress')}
                hint={t('new.settings.progressHint')}
                checked={progress}
                onCheckedChange={setProgress}
              />
              <SettingRow
                id={`${uid}-grades`}
                icon={ExamIcon}
                label={t('features.grades')}
                hint={t('new.settings.gradesHint')}
                checked={grades}
                onCheckedChange={setGrades}
              />
              <SettingRow
                id={`${uid}-parent-chat`}
                icon={ChatsCircleIcon}
                label={t('features.parentChat')}
                hint={t('new.settings.parentChatHint')}
                checked={parentNotes}
                onCheckedChange={setParentNotes}
              />
            </div>
          ) : (
            <div>
              <SettingRow
                id={`${uid}-chat`}
                icon={ChatsCircleIcon}
                label={t('features.groupChat')}
                hint={t('new.settings.groupChatHint')}
                checked={chat}
                onCheckedChange={setChat}
              />
            </div>
          )}

          <div className="border-t border-line">
            <SettingRow
              id={`${uid}-heatmap`}
              icon={FireIcon}
              label={t('features.heatmap')}
              hint={t('new.settings.heatmapHint')}
              checked={heatmap}
              onCheckedChange={setHeatmap}
            />
            {heatmap && (
              <div className="flex flex-col gap-1.5 pb-4 ps-9 text-start">
                <label htmlFor={`${uid}-heatmap-goal`} className="text-small font-medium text-ink">
                  {t('new.fields.heatmapGoal')}
                </label>
                <Input
                  id={`${uid}-heatmap-goal`}
                  value={heatmapGoal}
                  onChange={(e) => setHeatmapGoal(e.target.value)}
                  placeholder={t('new.fields.heatmapGoalPlaceholder')}
                  maxLength={160}
                  autoComplete="off"
                />
              </div>
            )}
          </div>
        </section>

        <div className="px-4 pt-6">
          <Button
            type="submit"
            size="lg"
            className="w-full sm:ms-auto sm:flex sm:w-56"
            disabled={isPending || name.trim().length < 2}
          >
            {isPending && !confirmOpen && <CircleNotchIcon className="animate-spin" />}
            {isPending && !confirmOpen ? t('edit.saving') : t('edit.save')}
          </Button>
        </div>
      </form>

      {canDelete && (
        <section
          aria-labelledby={`${uid}-danger`}
          className="mx-4 mt-10 rounded-2xl border border-destructive/30 p-4 text-start"
        >
          <h2 id={`${uid}-danger`} className="text-heading font-semibold text-destructive">
            {t('edit.dangerTitle')}
          </h2>
          <p className="mt-1 text-small text-ink-2">{t('edit.dangerBody')}</p>
          <Button
            type="button"
            variant="destructive"
            className="mt-4"
            onClick={() => setConfirmOpen(true)}
            disabled={isPending}
          >
            <TrashIcon />
            {t('edit.delete')}
          </Button>
        </section>
      )}

      <Dialog open={confirmOpen} onOpenChange={(open) => !isPending && setConfirmOpen(open)}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md">
          <DialogHeader className="text-start">
            <DialogTitle>{t('edit.confirmTitle', { name: initial.name })}</DialogTitle>
            <DialogDescription>{t('edit.confirmBody')}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmOpen(false)}
              disabled={isPending}
            >
              {t('edit.cancel')}
            </Button>
            <Button type="button" variant="destructive" onClick={handleDelete} disabled={isPending}>
              {isPending && <CircleNotchIcon className="animate-spin" />}
              {isPending ? t('edit.deleting') : t('edit.confirmDelete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

'use client'

import { useId, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import {
  BookOpenTextIcon,
  CalendarCheckIcon,
  ChalkboardTeacherIcon,
  ChatsCircleIcon,
  CheckCircleIcon,
  CheckIcon,
  CircleIcon,
  CircleNotchIcon,
  ExamIcon,
  FireIcon,
  StorefrontIcon,
  UsersThreeIcon,
  type Icon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { createCircleAction } from '@/features/circles/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

export interface AdminMosqueOption {
  id: string
  name: string
}

export interface NewCircleFormProps {
  managedMosques: AdminMosqueOption[]
  /** Preselect a type and open step 2 (`/circles/new?type=learning`). */
  initialType?: CircleKind | null
}

type CircleKind = 'learning' | 'friends'

const TYPE_ICON: Record<CircleKind, Icon> = {
  friends: UsersThreeIcon,
  learning: ChalkboardTeacherIcon,
}

/** A labelled switch with a one-line explanation (the whole row toggles). */
function SettingRow({
  id,
  icon: RowIcon,
  label,
  hint,
  badge,
  checked,
  onCheckedChange,
}: {
  id: string
  icon: Icon
  label: string
  hint: string
  badge?: ReactNode
  checked: boolean
  onCheckedChange: (next: boolean) => void
}) {
  return (
    <div className="flex items-start gap-3 border-b border-line py-3.5 last:border-b-0">
      <RowIcon aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-ink" />
      <div className="min-w-0 flex-1 text-start">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <label htmlFor={id} className="cursor-pointer text-name font-semibold text-ink">
            {label}
          </label>
          {badge}
        </div>
        <p id={`${id}-hint`} className="mt-0.5 text-small text-ink-2">
          {hint}
        </p>
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-describedby={`${id}-hint`}
        className="mt-0.5"
      />
    </div>
  )
}

export function NewCircleForm({ managedMosques, initialType = null }: NewCircleFormProps) {
  const router = useRouter()
  const t = useTranslations('circles')
  const dir = useLocale().startsWith('ar') ? 'rtl' : 'ltr'
  const uid = useId()
  const [isPending, startTransition] = useTransition()

  const [type, setType] = useState<CircleKind | null>(initialType)
  const [step, setStep] = useState<1 | 2>(initialType ? 2 : 1)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [mosqueId, setMosqueId] = useState<string>('none')
  const [listed, setListed] = useState(false)

  // Learning circle settings (defaults = create_circle defaults)
  const [attendance, setAttendance] = useState(true)
  const [progress, setProgress] = useState(true)
  const [grades, setGrades] = useState(false)
  const [parentNotes, setParentNotes] = useState(true)
  // Friends circle settings
  const [chat, setChat] = useState(true)
  // Consistency heatmap (both circle types)
  const [heatmap, setHeatmap] = useState(false)
  const [heatmapGoal, setHeatmapGoal] = useState('')

  const goTo = (next: 1 | 2) => {
    setStep(next)
    window.scrollTo({ top: 0 })
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!type) return

    const common = {
      name,
      description: description.trim() || null,
      mosque_id: mosqueId === 'none' ? null : mosqueId,
      listed: mosqueId !== 'none' && listed,
    }

    startTransition(async () => {
      const heatmapSettings = {
        heatmap,
        heatmap_goal: heatmap ? heatmapGoal.trim() || null : null,
      }
      const result = await createCircleAction(
        type === 'learning'
          ? {
              ...common,
              type: 'learning',
              settings: {
                attendance,
                progress,
                grades,
                parent_notes: parentNotes,
                ...heatmapSettings,
              },
            }
          : { ...common, type: 'friends', settings: { chat, ...heatmapSettings } },
      )

      if (!result.ok) {
        toast.error(result.error)
        return
      }

      toast.success(t('new.created'))
      router.push(`/circles/${result.data.id}`)
      router.refresh()
    })
  }

  const stepBar = (
    <div className="px-4 pt-4">
      <div className="flex gap-1.5" aria-hidden="true">
        <span className="h-1 flex-1 rounded-full bg-ink" />
        <span className={cn('h-1 flex-1 rounded-full', step === 2 ? 'bg-ink' : 'bg-line')} />
      </div>
      <p className="mt-2 text-meta font-medium text-ink-2">{t('new.step', { step })}</p>
    </div>
  )

  if (step === 1 || !type) {
    const options: CircleKind[] = ['friends', 'learning']
    return (
      <div className="mx-auto w-full max-w-[680px] pb-8">
        {stepBar}
        <div className="px-4 pt-3 text-start">
          <h2 id={`${uid}-type`} className="text-title font-semibold leading-tight text-ink">
            {t('new.typeQuestion')}
          </h2>
          <p className="mt-1 text-small text-ink-2">{t('new.typeHelp')}</p>
        </div>

        <div
          role="radiogroup"
          aria-labelledby={`${uid}-type`}
          className="grid grid-cols-1 gap-3 px-4 pt-5 sm:grid-cols-2"
        >
          {options.map((kind) => {
            const KindIcon = TYPE_ICON[kind]
            const selected = type === kind
            return (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setType(kind)}
                className={cn(
                  'flex flex-col gap-4 rounded-xl border p-5 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  selected
                    ? 'border-ink bg-[#f7f8fb] shadow-[inset_0_0_0_1px_var(--ink)]'
                    : 'border-line hover:border-seen',
                )}
              >
                <div className="flex items-start gap-4">
                  <span
                    className={cn(
                      'grid size-14 shrink-0 place-items-center rounded-xl transition-colors',
                      selected ? 'bg-ink text-white' : 'bg-tint text-ink',
                    )}
                  >
                    <KindIcon aria-hidden="true" className="size-8" weight={selected ? 'fill' : 'regular'} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[18px] font-semibold leading-snug text-ink">
                      {t(`new.${kind}.title`)}
                    </span>
                    <span className="mt-1 block text-small text-ink-2">{t(`new.${kind}.tagline`)}</span>
                  </span>
                  {selected ? (
                    <CheckCircleIcon weight="fill" aria-hidden="true" className="size-6 shrink-0 text-ink" />
                  ) : (
                    <CircleIcon aria-hidden="true" className="size-6 shrink-0 text-seen" />
                  )}
                </div>
                <ul className="flex flex-col gap-2 border-t border-line pt-4">
                  {(['point1', 'point2', 'point3'] as const).map((p) => (
                    <li key={p} className="flex items-start gap-2 text-small text-ink">
                      <CheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-2" weight="bold" />
                      <span>{t(`new.${kind}.${p}`)}</span>
                    </li>
                  ))}
                </ul>
              </button>
            )
          })}
        </div>

        <div className="px-4 pt-6">
          <Button
            type="button"
            size="lg"
            className="w-full sm:ms-auto sm:flex sm:w-56"
            disabled={!type}
            onClick={() => goTo(2)}
          >
            {t('new.continue')}
          </Button>
        </div>
      </div>
    )
  }

  const TypeIcon = TYPE_ICON[type]

  return (
    <form onSubmit={handleSubmit} className="mx-auto w-full max-w-[680px] pb-8">
      {stepBar}

      {/* Chosen type */}
      <div className="mx-4 mt-3 flex items-center gap-3 rounded-xl border border-line p-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-ink text-white">
          <TypeIcon weight="fill" aria-hidden="true" className="size-6" />
        </span>
        <div className="min-w-0 flex-1 text-start">
          <p className="text-name font-semibold text-ink">{t(`new.${type}.title`)}</p>
          <p className="truncate text-meta text-ink-2">{t(`new.${type}.tagline`)}</p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => goTo(1)}>
          {t('new.change')}
        </Button>
      </div>

      {/* Details */}
      <section aria-labelledby={`${uid}-details`} className="px-4">
        <h2 id={`${uid}-details`} className="pb-3 pt-6 text-heading font-semibold text-ink">
          {t('new.detailsTitle')}
        </h2>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5 text-start">
            <label htmlFor={`${uid}-name`} className="text-small font-medium text-ink">
              {t('new.fields.name')}
            </label>
            <Input
              id={`${uid}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t(
                type === 'learning'
                  ? 'new.fields.namePlaceholderLearning'
                  : 'new.fields.namePlaceholderFriends',
              )}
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

          {managedMosques.length > 0 && (
            <div className="flex flex-col gap-1.5 text-start">
              <label htmlFor={`${uid}-mosque`} className="text-small font-medium text-ink">
                {t('new.fields.mosque')}
              </label>
              <Select
                dir={dir}
                value={mosqueId}
                onValueChange={(value) => {
                  setMosqueId(value)
                  if (value === 'none') setListed(false)
                }}
              >
                <SelectTrigger id={`${uid}-mosque`}>
                  <SelectValue placeholder={t('new.fields.mosqueNone')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('new.fields.mosqueNone')}</SelectItem>
                  {managedMosques.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {mosqueId !== 'none' && (
                <SettingRow
                  id={`${uid}-listed`}
                  icon={StorefrontIcon}
                  label={t('new.fields.listed')}
                  hint={t('new.fields.listedHint')}
                  checked={listed}
                  onCheckedChange={setListed}
                />
              )}
            </div>
          )}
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
          {isPending && <CircleNotchIcon className="animate-spin" />}
          {isPending ? t('new.submitting') : t('new.submit')}
        </Button>
      </div>
    </form>
  )
}

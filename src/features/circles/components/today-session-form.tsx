'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import {
  BookOpenTextIcon,
  CaretDownIcon,
  CircleNotchIcon,
  StarIcon,
  StudentIcon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { LearningCircleSettings } from '@/core/circles'
import type { TodaySessionState } from '@/core/progress'
import type { AttendanceStatus, ProgressKind } from '@/core/schemas/progress'
import { getSurah, SURAHS } from '@/core/quran/surahs'
import type { StudentWithGuardianInfo } from '@/core/students'
import { saveSessionAction } from '@/features/circles/actions'
import { EmptyState } from '@/components/social/empty-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { CircleAvatar } from './circle-ui'

export interface TodaySessionFormProps {
  circleId: string
  sessionDate: string
  settings: LearningCircleSettings
  students: StudentWithGuardianInfo[]
  todayState: TodaySessionState
}

interface ProgressDraft {
  enabled: boolean
  kind: ProgressKind
  surahFrom: number
  ayahFrom: number
  surahTo: number
  ayahTo: number
  tajweedRating: number | null
  fluencyRating: number | null
  grade: string
  note: string
}

const ATTENDANCE_OPTIONS: readonly AttendanceStatus[] = [
  'present',
  'late',
  'absent',
  'excused',
]

function createDefaultDraft(): ProgressDraft {
  return {
    enabled: false,
    kind: 'memorization',
    surahFrom: 78, // An-Naba (Juz Amma default)
    ayahFrom: 1,
    surahTo: 78,
    ayahTo: 10,
    tajweedRating: 4,
    fluencyRating: 4,
    grade: '',
    note: '',
  }
}

function StarRatingInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: number | null
  onChange: (next: number) => void
}) {
  return (
    <div className="flex flex-col gap-1 text-start" role="group" aria-label={label}>
      <span className="text-meta font-medium text-ink-2">{label}</span>
      <div className="-ms-1 flex items-center">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = (value ?? 0) >= star
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              aria-label={`${label} ${star}/5`}
              aria-pressed={filled}
              className="grid size-9 place-items-center rounded-full hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              <StarIcon
                weight={filled ? 'fill' : 'regular'}
                className={cn('size-5', filled ? 'text-ink' : 'text-seen')}
              />
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function TodaySessionForm({
  circleId,
  sessionDate,
  settings,
  students,
  todayState,
}: TodaySessionFormProps) {
  const router = useRouter()
  const t = useTranslations('circles.detail.session')
  const locale = useLocale()
  const isArabic = locale.startsWith('ar')
  const [isPending, startTransition] = useTransition()

  const [sessionTitle, setSessionTitle] = useState(todayState.session?.title ?? '')
  const [attendance, setAttendance] = useState<Record<string, AttendanceStatus>>(
    () => ({ ...todayState.attendanceByStudent }),
  )
  const [drafts, setDrafts] = useState<Record<string, ProgressDraft>>(() => {
    const initial: Record<string, ProgressDraft> = {}
    for (const s of students) {
      initial[s.id] = createDefaultDraft()
    }
    return initial
  })

  const updateDraft = (studentId: string, patch: Partial<ProgressDraft>) => {
    setDrafts((prev) => {
      const current = prev[studentId] ?? createDefaultDraft()
      const next = { ...current, ...patch }

      // Keep surah/ayah bounds valid when surah changes
      const fromSurah = getSurah(next.surahFrom)
      if (fromSurah && next.ayahFrom > fromSurah.ayahCount) {
        next.ayahFrom = fromSurah.ayahCount
      }
      if (next.ayahFrom < 1) next.ayahFrom = 1

      if (next.surahTo < next.surahFrom) {
        next.surahTo = next.surahFrom
      }

      const toSurah = getSurah(next.surahTo)
      if (toSurah && next.ayahTo > toSurah.ayahCount) {
        next.ayahTo = toSurah.ayahCount
      }
      if (next.ayahTo < 1) next.ayahTo = 1
      if (next.surahTo === next.surahFrom && next.ayahTo < next.ayahFrom) {
        next.ayahTo = next.ayahFrom
      }

      return { ...prev, [studentId]: next }
    })
  }

  const handleSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const attendanceRows = settings.attendance
      ? Object.entries(attendance).map(([student_id, status]) => ({
          student_id,
          status,
          note: null,
        }))
      : []

    const progressRows = settings.progress
      ? students
          .map((s) => ({ studentId: s.id, draft: drafts[s.id] }))
          .filter((item) => item.draft?.enabled)
          .map(({ studentId, draft }) => {
            const parsedGrade =
              settings.grades && draft.grade.trim() !== ''
                ? Number.parseFloat(draft.grade)
                : null
            return {
              student_id: studentId,
              kind: draft.kind,
              surah_from: draft.surahFrom,
              ayah_from: draft.ayahFrom,
              surah_to: draft.surahTo,
              ayah_to: draft.ayahTo,
              tajweed_rating: draft.tajweedRating,
              fluency_rating: draft.fluencyRating,
              grade:
                parsedGrade !== null && Number.isFinite(parsedGrade) ? parsedGrade : null,
              note: draft.note.trim() || null,
            }
          })
      : []

    if (attendanceRows.length === 0 && progressRows.length === 0) {
      toast.info(t('nothingToSave'))
      return
    }

    startTransition(async () => {
      const res = await saveSessionAction({
        circle_id: circleId,
        session_date: sessionDate,
        session_title: sessionTitle.trim() || null,
        attendance: attendanceRows,
        progress: progressRows,
      })

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      // Collapse saved progress drafts so re-saving won't duplicate entries
      setDrafts((prev) => {
        const next: Record<string, ProgressDraft> = {}
        for (const [id, d] of Object.entries(prev)) {
          next[id] = { ...d, enabled: false, note: '' }
        }
        return next
      })

      toast.success(t('saved'))
      router.refresh()
    })
  }

  if (students.length === 0) {
    return <EmptyState icon={StudentIcon} title={t('title')} body={t('noStudents')} />
  }

  const dateLabel = (() => {
    try {
      return new Intl.DateTimeFormat(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC',
      }).format(new Date(`${sessionDate}T12:00:00Z`))
    } catch {
      return sessionDate
    }
  })()

  const selectClass =
    'h-10 w-full rounded-[10px] border border-input bg-[#fafafa] px-2 text-small text-ink focus-visible:border-ring focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
  const fieldLabel = 'text-meta font-medium text-ink-2'

  return (
    <form onSubmit={handleSave} className="flex flex-col">
      <div className="px-4 pt-4 text-start">
        <h3 className="text-heading font-semibold text-ink">{t('title')}</h3>
        <p className="mt-0.5 text-small text-ink-2">{t('subtitle', { date: dateLabel })}</p>
        <div className="mt-3 flex flex-col gap-1.5">
          <Label htmlFor="today-session-title" className="text-small font-medium text-ink">
            {t('sessionTitleLabel')}
          </Label>
          <Input
            id="today-session-title"
            value={sessionTitle}
            onChange={(e) => setSessionTitle(e.target.value)}
            placeholder={t('sessionTitlePlaceholder')}
            maxLength={160}
          />
        </div>
      </div>

      <ul className="mt-3">
        {students.map((student) => {
          const currentAtt = attendance[student.id]
          const draft = drafts[student.id] ?? createDefaultDraft()
          const savedCount = todayState.progressCountByStudent[student.id] ?? 0
          const fromSurah = getSurah(draft.surahFrom)
          const toSurah = getSurah(draft.surahTo)

          return (
            <li key={student.id} className="flex flex-col gap-3 border-t border-line px-4 py-4">
              <div className="flex items-center gap-3">
                <CircleAvatar name={student.display_name} size={40} />
                <div className="min-w-0 flex-1 text-start">
                  <Link
                    href={`/circles/${circleId}/students/${student.id}`}
                    className="block truncate text-name font-semibold text-ink hover:underline"
                  >
                    {student.display_name}
                  </Link>
                  {savedCount > 0 && (
                    <p className="text-meta text-ink-2">{t('savedToday', { count: savedCount })}</p>
                  )}
                </div>
                {settings.progress && (
                  <Button
                    type="button"
                    size="sm"
                    variant={draft.enabled ? 'default' : 'secondary'}
                    aria-expanded={draft.enabled}
                    onClick={() => updateDraft(student.id, { enabled: !draft.enabled })}
                  >
                    <BookOpenTextIcon />
                    {draft.enabled ? t('removeProgress') : t('addProgress')}
                    <CaretDownIcon
                      className={cn('size-3.5 transition-transform', draft.enabled && 'rotate-180')}
                    />
                  </Button>
                )}
              </div>

              {settings.attendance && (
                <div
                  role="radiogroup"
                  aria-label={student.display_name}
                  className="grid grid-cols-4 gap-1 rounded-[10px] bg-fill p-1"
                >
                  {ATTENDANCE_OPTIONS.map((status) => {
                    const on = currentAtt === status
                    return (
                      <button
                        key={status}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() =>
                          setAttendance((prev) => ({
                            ...prev,
                            [student.id]: status,
                          }))
                        }
                        className={cn(
                          'h-8 truncate rounded-[8px] px-1 text-meta font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                          on
                            ? status === 'absent'
                              ? 'bg-destructive text-white'
                              : 'bg-ink text-white'
                            : 'text-ink-2 hover:text-ink',
                        )}
                      >
                        {t(`attendance.${status}`)}
                      </button>
                    )
                  })}
                </div>
              )}

              {settings.progress && draft.enabled && (
                <div className="flex flex-col gap-4 rounded-xl border border-line p-3 text-start">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={fieldLabel}>{t('kind')}</span>
                    {(['memorization', 'revision'] as const).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        aria-pressed={draft.kind === kind}
                        onClick={() => updateDraft(student.id, { kind })}
                        className={cn(
                          'h-8 rounded-full px-3 text-meta font-semibold transition-colors',
                          draft.kind === kind ? 'bg-ink text-white' : 'bg-fill text-ink',
                        )}
                      >
                        {t(`kinds.${kind}`)}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2.5 sm:grid-cols-[minmax(0,1fr)_6rem_minmax(0,1fr)_6rem]">
                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`surah-from-${student.id}`} className={fieldLabel}>
                        {t('surahFrom')}
                      </Label>
                      <select
                        id={`surah-from-${student.id}`}
                        value={draft.surahFrom}
                        onChange={(e) => {
                          const num = Number.parseInt(e.target.value, 10)
                          updateDraft(student.id, {
                            surahFrom: num,
                            surahTo: num,
                            ayahFrom: 1,
                            ayahTo: Math.min(10, getSurah(num)?.ayahCount ?? 1),
                          })
                        }}
                        className={selectClass}
                      >
                        {SURAHS.map((s) => (
                          <option key={s.number} value={s.number}>
                            {s.number}. {isArabic ? s.nameArabic : s.nameEnglish}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`ayah-from-${student.id}`} className={fieldLabel}>
                        {t('ayahFrom')}
                      </Label>
                      <Input
                        id={`ayah-from-${student.id}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={fromSurah?.ayahCount ?? 286}
                        value={draft.ayahFrom}
                        onChange={(e) =>
                          updateDraft(student.id, {
                            ayahFrom: Number.parseInt(e.target.value, 10) || 1,
                          })
                        }
                        className="h-10 md:h-10"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`surah-to-${student.id}`} className={fieldLabel}>
                        {t('surahTo')}
                      </Label>
                      <select
                        id={`surah-to-${student.id}`}
                        value={draft.surahTo}
                        onChange={(e) => {
                          const num = Number.parseInt(e.target.value, 10)
                          updateDraft(student.id, {
                            surahTo: num,
                            ayahTo: Math.min(draft.ayahTo, getSurah(num)?.ayahCount ?? 1),
                          })
                        }}
                        className={selectClass}
                      >
                        {SURAHS.filter((s) => s.number >= draft.surahFrom).map((s) => (
                          <option key={s.number} value={s.number}>
                            {s.number}. {isArabic ? s.nameArabic : s.nameEnglish}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`ayah-to-${student.id}`} className={fieldLabel}>
                        {t('ayahTo')}
                      </Label>
                      <Input
                        id={`ayah-to-${student.id}`}
                        type="number"
                        inputMode="numeric"
                        min={draft.surahTo === draft.surahFrom ? draft.ayahFrom : 1}
                        max={toSurah?.ayahCount ?? 286}
                        value={draft.ayahTo}
                        onChange={(e) =>
                          updateDraft(student.id, {
                            ayahTo: Number.parseInt(e.target.value, 10) || 1,
                          })
                        }
                        className="h-10 md:h-10"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                    <StarRatingInput
                      label={t('tajweed')}
                      value={draft.tajweedRating}
                      onChange={(v) => updateDraft(student.id, { tajweedRating: v })}
                    />
                    <StarRatingInput
                      label={t('fluency')}
                      value={draft.fluencyRating}
                      onChange={(v) => updateDraft(student.id, { fluencyRating: v })}
                    />
                    {settings.grades && (
                      <div className="flex w-28 flex-col gap-1">
                        <Label htmlFor={`grade-${student.id}`} className={fieldLabel}>
                          {t('grade')}
                        </Label>
                        <Input
                          id={`grade-${student.id}`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={100}
                          step="0.5"
                          value={draft.grade}
                          onChange={(e) => updateDraft(student.id, { grade: e.target.value })}
                          className="h-10 md:h-10"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`note-${student.id}`} className={fieldLabel}>
                      {t('note')}
                    </Label>
                    <Textarea
                      id={`note-${student.id}`}
                      rows={2}
                      value={draft.note}
                      onChange={(e) => updateDraft(student.id, { note: e.target.value })}
                      placeholder={t('notePlaceholder')}
                      maxLength={1000}
                    />
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      <div className="sticky bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-10 border-t border-line bg-background/95 px-4 py-3 backdrop-blur md:bottom-0">
        <Button type="submit" size="lg" disabled={isPending} className="w-full sm:ms-auto sm:flex sm:w-56">
          {isPending && <CircleNotchIcon className="animate-spin" />}
          {isPending ? t('saving') : t('saveButton')}
        </Button>
      </div>
    </form>
  )
}

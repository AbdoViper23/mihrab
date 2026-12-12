'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { BookOpen, CalendarCheck, ChevronDown, ChevronUp, Loader2, Save, Star } from 'lucide-react'
import { toast } from 'sonner'
import type { LearningCircleSettings } from '@/core/circles'
import type { TodaySessionState } from '@/core/progress'
import type { AttendanceStatus, ProgressKind } from '@/core/schemas/progress'
import { getSurah, SURAHS } from '@/core/quran/surahs'
import type { StudentWithGuardianInfo } from '@/core/students'
import { saveSessionAction } from '@/features/circles/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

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
    <div className="flex flex-col gap-1 text-start">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = (value ?? 0) >= star
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              aria-label={`${label} ${star}/5`}
              className="rounded p-1 hover:bg-muted focus:outline-none"
            >
              <Star
                className={`size-4 ${
                  filled ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground/40'
                }`}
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
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          {t('noStudents')}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="text-start">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarCheck className="size-4 text-primary" />
          <span>{t('title')}</span>
        </CardTitle>
        <CardDescription>{t('subtitle', { date: sessionDate })}</CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSave} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5 text-start">
            <Label htmlFor="today-session-title">{t('sessionTitleLabel')}</Label>
            <Input
              id="today-session-title"
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              placeholder={t('sessionTitlePlaceholder')}
              maxLength={160}
            />
          </div>

          <div className="flex flex-col gap-3">
            {students.map((student) => {
              const currentAtt = attendance[student.id]
              const draft = drafts[student.id] ?? createDefaultDraft()
              const savedCount = todayState.progressCountByStudent[student.id] ?? 0
              const fromSurah = getSurah(draft.surahFrom)
              const toSurah = getSurah(draft.surahTo)

              return (
                <div
                  key={student.id}
                  className="flex flex-col gap-3 rounded-xl border bg-card p-3.5"
                >
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2 text-start">
                      <Link
                        href={`/circles/${circleId}/students/${student.id}`}
                        className="text-sm font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {student.display_name}
                      </Link>
                      {savedCount > 0 && (
                        <Badge variant="secondary" className="text-[11px]">
                          {t('savedToday', { count: savedCount })}
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {settings.attendance &&
                        ATTENDANCE_OPTIONS.map((status) => (
                          <Button
                            key={status}
                            type="button"
                            size="sm"
                            variant={currentAtt === status ? 'default' : 'outline'}
                            onClick={() =>
                              setAttendance((prev) => ({
                                ...prev,
                                [student.id]: status,
                              }))
                            }
                            className="h-7 px-2.5 text-xs"
                          >
                            {t(`attendance.${status}`)}
                          </Button>
                        ))}

                      {settings.progress && (
                        <Button
                          type="button"
                          size="sm"
                          variant={draft.enabled ? 'secondary' : 'ghost'}
                          onClick={() =>
                            updateDraft(student.id, { enabled: !draft.enabled })
                          }
                          className="h-7 px-2.5 text-xs text-primary"
                        >
                          <BookOpen className="size-3.5" />
                          <span>
                            {draft.enabled ? t('removeProgress') : t('addProgress')}
                          </span>
                          {draft.enabled ? (
                            <ChevronUp className="size-3.5" />
                          ) : (
                            <ChevronDown className="size-3.5" />
                          )}
                        </Button>
                      )}
                    </div>
                  </div>

                  {settings.progress && draft.enabled && (
                    <div className="flex flex-col gap-3 border-t pt-3 text-start">
                      {/* Kind toggle */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t('kind')}:
                        </span>
                        {(['memorization', 'revision'] as const).map((kind) => (
                          <Button
                            key={kind}
                            type="button"
                            size="sm"
                            variant={draft.kind === kind ? 'default' : 'outline'}
                            onClick={() => updateDraft(student.id, { kind })}
                            className="h-7 px-2.5 text-xs"
                          >
                            {t(`kinds.${kind}`)}
                          </Button>
                        ))}
                      </div>

                      {/* Surah/Ayah From -> To */}
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <div className="flex flex-col gap-1">
                          <Label
                            htmlFor={`surah-from-${student.id}`}
                            className="text-xs text-muted-foreground"
                          >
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
                            className="h-9 rounded-md border border-input bg-background px-2 text-xs text-foreground"
                          >
                            {SURAHS.map((s) => (
                              <option key={s.number} value={s.number}>
                                {s.number}. {isArabic ? s.nameArabic : s.nameEnglish}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1">
                          <Label
                            htmlFor={`ayah-from-${student.id}`}
                            className="text-xs text-muted-foreground"
                          >
                            {t('ayahFrom')} (1–{fromSurah?.ayahCount ?? 1})
                          </Label>
                          <Input
                            id={`ayah-from-${student.id}`}
                            type="number"
                            min={1}
                            max={fromSurah?.ayahCount ?? 286}
                            value={draft.ayahFrom}
                            onChange={(e) =>
                              updateDraft(student.id, {
                                ayahFrom: Number.parseInt(e.target.value, 10) || 1,
                              })
                            }
                            className="h-9 text-xs"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <Label
                            htmlFor={`surah-to-${student.id}`}
                            className="text-xs text-muted-foreground"
                          >
                            {t('surahTo')}
                          </Label>
                          <select
                            id={`surah-to-${student.id}`}
                            value={draft.surahTo}
                            onChange={(e) => {
                              const num = Number.parseInt(e.target.value, 10)
                              updateDraft(student.id, {
                                surahTo: num,
                                ayahTo: Math.min(
                                  draft.ayahTo,
                                  getSurah(num)?.ayahCount ?? 1,
                                ),
                              })
                            }}
                            className="h-9 rounded-md border border-input bg-background px-2 text-xs text-foreground"
                          >
                            {SURAHS.filter((s) => s.number >= draft.surahFrom).map((s) => (
                              <option key={s.number} value={s.number}>
                                {s.number}. {isArabic ? s.nameArabic : s.nameEnglish}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1">
                          <Label
                            htmlFor={`ayah-to-${student.id}`}
                            className="text-xs text-muted-foreground"
                          >
                            {t('ayahTo')} (1–{toSurah?.ayahCount ?? 1})
                          </Label>
                          <Input
                            id={`ayah-to-${student.id}`}
                            type="number"
                            min={draft.surahTo === draft.surahFrom ? draft.ayahFrom : 1}
                            max={toSurah?.ayahCount ?? 286}
                            value={draft.ayahTo}
                            onChange={(e) =>
                              updateDraft(student.id, {
                                ayahTo: Number.parseInt(e.target.value, 10) || 1,
                              })
                            }
                            className="h-9 text-xs"
                          />
                        </div>
                      </div>

                      {/* Ratings + optional Grade */}
                      <div className="flex flex-wrap items-end gap-5">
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
                            <Label
                              htmlFor={`grade-${student.id}`}
                              className="text-xs text-muted-foreground"
                            >
                              {t('grade')}
                            </Label>
                            <Input
                              id={`grade-${student.id}`}
                              type="number"
                              min={0}
                              max={100}
                              step="0.5"
                              value={draft.grade}
                              onChange={(e) =>
                                updateDraft(student.id, { grade: e.target.value })
                              }
                              className="h-8 text-xs"
                            />
                          </div>
                        )}
                      </div>

                      {/* Note */}
                      <div className="flex flex-col gap-1">
                        <Label
                          htmlFor={`note-${student.id}`}
                          className="text-xs text-muted-foreground"
                        >
                          {t('note')}
                        </Label>
                        <Textarea
                          id={`note-${student.id}`}
                          rows={2}
                          value={draft.note}
                          onChange={(e) =>
                            updateDraft(student.id, { note: e.target.value })
                          }
                          placeholder={t('notePlaceholder')}
                          maxLength={1000}
                          className="text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              <span>{isPending ? t('saving') : t('saveButton')}</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

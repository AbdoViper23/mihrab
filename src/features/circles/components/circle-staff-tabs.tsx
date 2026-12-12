'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  Check,
  Copy,
  Link2,
  Loader2,
  Pencil,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import type {
  CircleInviteWithStudent,
  CircleType,
  LearningCircleSettings,
} from '@/core/circles'
import type { TodaySessionState } from '@/core/progress'
import type { StudentWithGuardianInfo } from '@/core/students'
import {
  addStudentAction,
  createInviteAction,
  removeStudentAction,
  renameStudentAction,
  revokeInviteAction,
} from '@/features/circles/actions'
import { TodaySessionForm } from '@/features/circles/components/today-session-form'
import { WhatsAppShareButton } from '@/features/share/whatsapp-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export interface CircleStaffTabsProps {
  circleId: string
  circleName: string
  circleType: CircleType
  settings: LearningCircleSettings
  sessionDate: string
  todayState: TodaySessionState
  siteUrl: string
  students: StudentWithGuardianInfo[]
  invites: CircleInviteWithStudent[]
}

interface ShareDialogState {
  code: string
  role: 'parent' | 'teacher' | 'student' | 'member'
  studentName?: string
}

export function CircleStaffTabs({
  circleId,
  circleName,
  circleType,
  settings,
  sessionDate,
  todayState,
  siteUrl,
  students,
  invites,
}: CircleStaffTabsProps) {
  const router = useRouter()
  const t = useTranslations('circles')

  const [newStudentName, setNewStudentName] = useState('')
  const [isPending, startTransition] = useTransition()

  const [renamingStudent, setRenamingStudent] = useState<{
    id: string
    name: string
  } | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const [shareDialog, setShareDialog] = useState<ShareDialogState | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const buildJoinUrl = (code: string) => `${siteUrl.replace(/\/+$/, '')}/join/${code}`

  const handleCopy = async (code: string) => {
    const url = buildJoinUrl(code)
    try {
      await navigator.clipboard.writeText(url)
      setCopiedCode(code)
      toast.success(t('detail.invites.copied'))
      setTimeout(() => {
        setCopiedCode((current) => (current === code ? null : current))
      }, 2000)
    } catch {
      toast.error(url)
    }
  }

  const handleAddStudent = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!newStudentName.trim()) return

    startTransition(async () => {
      const res = await addStudentAction(circleId, newStudentName)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setNewStudentName('')
      toast.success(t('detail.students.added'))
      router.refresh()
    })
  }

  const handleRenameSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!renamingStudent || !renameValue.trim()) return

    startTransition(async () => {
      const res = await renameStudentAction(circleId, renamingStudent.id, renameValue)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setRenamingStudent(null)
      toast.success(t('detail.students.renamed'))
      router.refresh()
    })
  }

  const handleRemoveStudent = (student: StudentWithGuardianInfo) => {
    const confirmed = window.confirm(
      t('detail.students.removeConfirm', { name: student.display_name }),
    )
    if (!confirmed) return

    startTransition(async () => {
      const res = await removeStudentAction(circleId, student.id)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('detail.students.removed'))
      router.refresh()
    })
  }

  const handleInviteParent = (student: StudentWithGuardianInfo) => {
    startTransition(async () => {
      const res = await createInviteAction({
        circle_id: circleId,
        role: 'parent',
        student_id: student.id,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('detail.invites.created'))
      setShareDialog({
        code: res.data.code,
        role: 'parent',
        studentName: student.display_name,
      })
      router.refresh()
    })
  }

  const handleCreateGeneralInvite = (role: 'teacher' | 'student' | 'member') => {
    startTransition(async () => {
      const res = await createInviteAction({
        circle_id: circleId,
        role,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('detail.invites.created'))
      setShareDialog({
        code: res.data.code,
        role,
      })
      router.refresh()
    })
  }

  const handleRevokeInvite = (code: string) => {
    startTransition(async () => {
      const res = await revokeInviteAction(circleId, code)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('detail.invites.revoked'))
      router.refresh()
    })
  }

  const shareUrl = shareDialog ? buildJoinUrl(shareDialog.code) : ''
  const shareText = shareDialog
    ? shareDialog.role === 'parent' && shareDialog.studentName
      ? t('detail.invites.whatsappParentText', {
          circle: circleName,
          student: shareDialog.studentName,
        })
      : t('detail.invites.whatsappGeneralText', { circle: circleName })
    : ''

  const showTodayTab =
    circleType === 'learning' && (settings.attendance || settings.progress)

  return (
    <>
      <Tabs
        defaultValue={
          showTodayTab ? 'today' : circleType === 'learning' ? 'students' : 'invites'
        }
        className="w-full"
      >
        <TabsList
          className={`grid w-full max-w-md ${showTodayTab ? 'grid-cols-3' : 'grid-cols-2'}`}
        >
          {showTodayTab && (
            <TabsTrigger value="today">{t('detail.tabs.today')}</TabsTrigger>
          )}
          <TabsTrigger value="students">
            {t('detail.tabs.students')} ({students.length})
          </TabsTrigger>
          <TabsTrigger value="invites">
            {t('detail.tabs.invites')} ({invites.length})
          </TabsTrigger>
        </TabsList>

        {showTodayTab && (
          <TabsContent value="today" className="mt-4">
            <TodaySessionForm
              circleId={circleId}
              sessionDate={sessionDate}
              settings={settings}
              students={students}
              todayState={todayState}
            />
          </TabsContent>
        )}

        {/* Students tab */}
        <TabsContent value="students" className="mt-4">
          <Card>
            <CardHeader className="text-start">
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4 text-primary" />
                <span>{t('detail.students.title')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <form
                onSubmit={handleAddStudent}
                className="flex flex-col gap-2 sm:flex-row sm:items-center"
              >
                <Input
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  placeholder={t('detail.students.addPlaceholder')}
                  maxLength={120}
                  className="flex-1"
                />
                <Button type="submit" disabled={isPending || !newStudentName.trim()}>
                  {isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <UserPlus className="size-4" />
                  )}
                  <span>
                    {isPending
                      ? t('detail.students.adding')
                      : t('detail.students.addButton')}
                  </span>
                </Button>
              </form>

              {students.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {t('detail.students.empty')}
                </p>
              ) : (
                <ul className="flex flex-col divide-y">
                  {students.map((student) => (
                    <li
                      key={student.id}
                      className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 text-start">
                        <Link
                          href={`/circles/${circleId}/students/${student.id}`}
                          className="text-sm font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {student.display_name}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={student.guardianCount > 0 ? 'secondary' : 'outline'}
                            className="text-[11px]"
                          >
                            {student.guardianCount > 0
                              ? t('detail.students.parentLinked', {
                                  count: student.guardianCount,
                                })
                              : t('detail.students.noParentYet')}
                          </Badge>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleInviteParent(student)}
                          className="h-8 text-xs"
                        >
                          <Link2 className="size-3.5" />
                          <span>{t('detail.students.inviteParent')}</span>
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => {
                            setRenamingStudent({
                              id: student.id,
                              name: student.display_name,
                            })
                            setRenameValue(student.display_name)
                          }}
                          aria-label={t('detail.students.rename')}
                          className="h-8 px-2.5 text-xs"
                        >
                          <Pencil className="size-3.5" />
                          <span className="sr-only sm:not-sr-only">
                            {t('detail.students.rename')}
                          </span>
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleRemoveStudent(student)}
                          aria-label={t('detail.students.remove')}
                          className="h-8 px-2 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Invites tab */}
        <TabsContent value="invites" className="mt-4">
          <Card>
            <CardHeader className="text-start">
              <CardTitle className="flex items-center gap-2 text-base">
                <Link2 className="size-4 text-primary" />
                <span>{t('detail.invites.title')}</span>
              </CardTitle>
              <CardDescription>{t('detail.invites.subtitle')}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center gap-2">
                {circleType === 'learning' ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleCreateGeneralInvite('teacher')}
                    >
                      <UserPlus className="size-4" />
                      <span>{t('detail.invites.createTeacher')}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleCreateGeneralInvite('student')}
                    >
                      <UserPlus className="size-4" />
                      <span>{t('detail.invites.createStudent')}</span>
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleCreateGeneralInvite('member')}
                  >
                    <UserPlus className="size-4" />
                    <span>{t('detail.invites.createMember')}</span>
                  </Button>
                )}
              </div>

              {invites.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {t('detail.invites.empty')}
                </p>
              ) : (
                <ul className="flex flex-col divide-y">
                  {invites.map((inv) => {
                    const isUsed = Boolean(
                      inv.used_at && (inv.role === 'parent' || inv.role === 'teacher'),
                    )
                    const isExpired = Boolean(
                      inv.expires_at && new Date(inv.expires_at).getTime() < Date.now(),
                    )
                    const statusLabel = isUsed
                      ? t('detail.invites.used')
                      : isExpired
                        ? t('detail.invites.expired')
                        : t('detail.invites.active')

                    return (
                      <li
                        key={inv.code}
                        className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 text-start">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="secondary">{t(`roles.${inv.role}`)}</Badge>
                            {inv.student_name && (
                              <span className="text-sm font-medium text-foreground">
                                {t('detail.invites.forStudent', { student: inv.student_name })}
                              </span>
                            )}
                            <Badge variant={isUsed || isExpired ? 'outline' : 'default'}>
                              {statusLabel}
                            </Badge>
                          </div>
                          <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
                            {buildJoinUrl(inv.code)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {!isUsed && !isExpired && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleCopy(inv.code)}
                              className="h-8 text-xs"
                            >
                              {copiedCode === inv.code ? (
                                <Check className="size-3.5" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                              <span>{t('detail.invites.copy')}</span>
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleRevokeInvite(inv.code)}
                            className="h-8 text-xs text-destructive hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                            <span>{t('detail.invites.revoke')}</span>
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Rename student dialog */}
      <Dialog
        open={Boolean(renamingStudent)}
        onOpenChange={(open) => {
          if (!open) setRenamingStudent(null)
        }}
      >
        <DialogContent>
          <DialogHeader className="text-start">
            <DialogTitle>{t('detail.students.renameTitle')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRenameSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 text-start">
              <Label htmlFor="rename-student-input">{t('detail.students.title')}</Label>
              <Input
                id="rename-student-input"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                required
                maxLength={120}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenamingStudent(null)}
              >
                {t('detail.students.cancel')}
              </Button>
              <Button type="submit" disabled={isPending || !renameValue.trim()}>
                {t('detail.students.renameSave')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Share invite dialog */}
      <Dialog
        open={Boolean(shareDialog)}
        onOpenChange={(open) => {
          if (!open) setShareDialog(null)
        }}
      >
        <DialogContent>
          <DialogHeader className="text-start">
            <DialogTitle>{t('detail.invites.dialogTitle')}</DialogTitle>
            <DialogDescription>
              {shareDialog?.role === 'parent' && shareDialog.studentName
                ? t('detail.invites.dialogParentDescription', {
                    student: shareDialog.studentName,
                  })
                : t('detail.invites.dialogGeneralDescription', { circle: circleName })}
            </DialogDescription>
          </DialogHeader>

          {shareDialog && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <Input readOnly value={shareUrl} className="font-mono text-xs" />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(shareDialog.code)}
                  className="shrink-0"
                >
                  {copiedCode === shareDialog.code ? (
                    <Check className="size-4" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                  <span>{t('detail.invites.copy')}</span>
                </Button>
              </div>

              <WhatsAppShareButton text={shareText} url={shareUrl} className="w-full" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import {
  CaretRightIcon,
  ChalkboardTeacherIcon,
  ChatsCircleIcon,
  CheckIcon,
  CircleNotchIcon,
  CopyIcon,
  DotsThreeIcon,
  LinkSimpleIcon,
  PencilSimpleIcon,
  StudentIcon,
  TrashIcon,
  UserPlusIcon,
  UsersThreeIcon,
  WhatsappLogoIcon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import type {
  CircleInviteWithStudent,
  CircleTeacher,
  CircleType,
  LearningCircleSettings,
} from '@/core/circles'
import { buildWhatsAppShareUrl } from '@/core/lessons'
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
import { EmptyState } from '@/components/social/empty-state'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { CircleAvatar, MetaChip } from './circle-ui'
import { GroupChatNotice } from './group-chat-notice'
import { MemberList } from './member-list'

export type StaffTab = 'today' | 'roster' | 'members' | 'progress' | 'chat' | 'invite'

export interface CircleStaffTabsProps {
  /** From `?tab=`; ignored when that tab isn't available for this circle. */
  initialTab?: StaffTab
  circleId: string
  circleName: string
  circleType: CircleType
  settings: LearningCircleSettings
  /** Friends circles: the stored group-chat choice. */
  groupChat: boolean
  sessionDate: string
  todayState: TodaySessionState
  siteUrl: string
  students: StudentWithGuardianInfo[]
  invites: CircleInviteWithStudent[]
  members: CircleTeacher[]
  currentUserId: string
}

interface ShareDialogState {
  code: string
  role: 'parent' | 'teacher' | 'student' | 'member'
  studentName?: string
}

const rowLink =
  'flex min-h-16 items-center gap-3 px-4 py-2 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

export function CircleStaffTabs({
  initialTab,
  circleId,
  circleName,
  circleType,
  settings,
  groupChat,
  sessionDate,
  todayState,
  siteUrl,
  students,
  invites,
  members,
  currentUserId,
}: CircleStaffTabsProps) {
  const router = useRouter()
  const t = useTranslations('circles')
  // Radix primitives default to LTR without a DirectionProvider.
  const dir = useLocale().startsWith('ar') ? 'rtl' : 'ltr'

  const [newStudentName, setNewStudentName] = useState('')
  const [isPending, startTransition] = useTransition()

  const [renamingStudent, setRenamingStudent] = useState<{
    id: string
    name: string
  } | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const [shareDialog, setShareDialog] = useState<ShareDialogState | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const learning = circleType === 'learning'
  const tabs: StaffTab[] = learning
    ? [
        ...(settings.attendance || settings.progress ? (['today'] as const) : []),
        'roster',
        ...(settings.progress ? (['progress'] as const) : []),
        ...(settings.parent_notes ? (['chat'] as const) : []),
        'invite',
      ]
    : ['members', ...(groupChat ? (['chat'] as const) : []), 'invite']
  const [tab, setTab] = useState<StaffTab>(
    initialTab && tabs.includes(initialTab) ? initialTab : tabs[0],
  )

  const buildJoinUrl = (code: string) => `${siteUrl.replace(/\/+$/, '')}/join/${code}`

  const inviteText = (role: CircleInviteWithStudent['role'], studentName?: string | null) =>
    role === 'parent' && studentName
      ? t('detail.invites.whatsappParentText', { circle: circleName, student: studentName })
      : t('detail.invites.whatsappGeneralText', { circle: circleName })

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
  const shareText = shareDialog ? inviteText(shareDialog.role, shareDialog.studentName) : ''

  const tabLabel = (key: StaffTab) => {
    if (key === 'roster') return `${t('detail.tabs.roster')} (${students.length})`
    if (key === 'members') return `${t('detail.tabs.members')} (${members.length})`
    return t(`detail.tabs.${key}`)
  }

  const studentPage = (id: string) => `/circles/${circleId}/students/${id}`

  const inviteParentButton = (student: StudentWithGuardianInfo) => (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      disabled={isPending}
      onClick={() => handleInviteParent(student)}
    >
      <UserPlusIcon />
      {t('detail.students.inviteParent')}
    </Button>
  )

  return (
    <>
      <Tabs dir={dir} value={tab} onValueChange={(v) => setTab(v as StaffTab)} className="w-full gap-0">
        <TabsList className="sticky top-14 z-20 overflow-x-auto bg-background [scrollbar-width:none]">
          {tabs.map((key) => (
            <TabsTrigger key={key} value={key} className="min-w-fit px-2.5">
              {tabLabel(key)}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Today's session */}
        {tabs.includes('today') && (
          <TabsContent value="today">
            <TodaySessionForm
              circleId={circleId}
              sessionDate={sessionDate}
              settings={settings}
              students={students}
              todayState={todayState}
            />
          </TabsContent>
        )}

        {/* Roster (learning) */}
        {tabs.includes('roster') && (
          <TabsContent value="roster">
            <form onSubmit={handleAddStudent} className="flex items-center gap-2 px-4 pt-4">
              <label htmlFor="add-student" className="sr-only">
                {t('detail.students.nameLabel')}
              </label>
              <Input
                id="add-student"
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                placeholder={t('detail.students.addPlaceholder')}
                maxLength={120}
                className="flex-1"
              />
              <Button
                type="submit"
                className="h-11 md:h-10"
                disabled={isPending || !newStudentName.trim()}
              >
                {isPending ? <CircleNotchIcon className="animate-spin" /> : <UserPlusIcon />}
                {isPending ? t('detail.students.adding') : t('detail.students.addButton')}
              </Button>
            </form>

            {students.length === 0 ? (
              <EmptyState
                icon={StudentIcon}
                title={t('detail.students.emptyTitle')}
                body={t('detail.students.empty')}
              />
            ) : (
              <ul className="pt-2">
                {students.map((student) => (
                  <li key={student.id} className="flex min-h-16 items-center gap-3 px-4 py-2">
                    <Link href={studentPage(student.id)} className="group flex min-w-0 flex-1 items-center gap-3">
                      <CircleAvatar name={student.display_name} size={44} />
                      <span className="min-w-0 flex-1 text-start">
                        <span className="block truncate text-name font-semibold text-ink group-hover:underline">
                          {student.display_name}
                        </span>
                        <span className="block text-meta leading-snug text-ink-2">
                          {student.guardianCount > 0
                            ? t('detail.students.parentLinked', { count: student.guardianCount })
                            : t('detail.students.noParentYet')}
                        </span>
                      </span>
                    </Link>
                    {inviteParentButton(student)}
                    <DropdownMenu dir={dir}>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isPending}
                          aria-label={t('detail.students.more', { name: student.display_name })}
                        >
                          <DotsThreeIcon weight="bold" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            setRenamingStudent({ id: student.id, name: student.display_name })
                            setRenameValue(student.display_name)
                          }}
                        >
                          <PencilSimpleIcon />
                          {t('detail.students.rename')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => handleRemoveStudent(student)}
                          className="text-destructive focus:text-destructive"
                        >
                          <TrashIcon />
                          {t('detail.students.remove')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        )}

        {/* Members (friends) */}
        {tabs.includes('members') && (
          <TabsContent value="members" className="pt-2">
            <MemberList members={members} currentUserId={currentUserId} />
            <div className="px-4 pt-4">
              <Button type="button" variant="secondary" className="w-full" onClick={() => setTab('invite')}>
                <UserPlusIcon />
                {t('detail.invites.createMember')}
              </Button>
            </div>
          </TabsContent>
        )}

        {/* Progress overview: one row per student, opens the timeline */}
        {tabs.includes('progress') && (
          <TabsContent value="progress">
            {students.length === 0 ? (
              <EmptyState icon={StudentIcon} title={t('detail.students.emptyTitle')} body={t('detail.progressTab.empty')} />
            ) : (
              <>
                <p className="px-4 pb-1 pt-4 text-start text-small text-ink-2">{t('detail.progressTab.intro')}</p>
                <ul>
                  {students.map((student) => {
                    const status = todayState.attendanceByStudent[student.id]
                    const saved = todayState.progressCountByStudent[student.id] ?? 0
                    return (
                      <li key={student.id}>
                        <Link href={studentPage(student.id)} className={rowLink}>
                          <CircleAvatar name={student.display_name} size={44} />
                          <span className="min-w-0 flex-1 text-start">
                            <span className="block truncate text-name font-semibold text-ink">
                              {student.display_name}
                            </span>
                            <span className="block truncate text-meta text-ink-2">
                              {status
                                ? t('detail.progressTab.today', {
                                    status: t(`detail.session.attendance.${status}`),
                                  })
                                : t('detail.progressTab.notMarked')}
                              {saved > 0 && ` · ${t('detail.session.savedToday', { count: saved })}`}
                            </span>
                          </span>
                          <CaretRightIcon aria-hidden="true" className="size-5 shrink-0 text-ink-2 rtl:-scale-x-100" />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
          </TabsContent>
        )}

        {/* Chat */}
        {tabs.includes('chat') && (
          <TabsContent value="chat">
            {!learning ? (
              <div className="px-4 pt-4">
                <GroupChatNotice enabled={groupChat} />
              </div>
            ) : students.length === 0 ? (
              <EmptyState icon={ChatsCircleIcon} title={t('detail.students.emptyTitle')} body={t('detail.chatTab.empty')} />
            ) : (
              <>
                <p className="px-4 pb-1 pt-4 text-start text-small text-ink-2">{t('detail.chatTab.intro')}</p>
                <ul>
                  {students.map((student) => (
                    <li key={student.id} className="flex min-h-16 items-center gap-3 px-4 py-2">
                      <CircleAvatar name={student.display_name} size={44} />
                      <span className="min-w-0 flex-1 text-start">
                        <span className="block truncate text-name font-semibold text-ink">
                          {student.display_name}
                        </span>
                        <span className="block text-meta leading-snug text-ink-2">
                          {student.guardianCount > 0
                            ? t('detail.chatTab.parents', { count: student.guardianCount })
                            : t('detail.chatTab.noParent')}
                        </span>
                      </span>
                      {student.guardianCount > 0 ? (
                        <Button asChild size="sm">
                          <Link href={`${studentPage(student.id)}?tab=chat`}>
                            <ChatsCircleIcon />
                            {t('detail.chatTab.openChat')}
                          </Link>
                        </Button>
                      ) : (
                        inviteParentButton(student)
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </TabsContent>
        )}

        {/* Invite */}
        <TabsContent value="invite">
          <div className="px-4 pt-4 text-start">
            <h3 className="text-heading font-semibold text-ink">{t('detail.invites.title')}</h3>
            <p className="mt-1 text-small text-ink-2">{t('detail.invites.subtitle')}</p>
            <div className={cn('mt-4 grid gap-2', learning ? 'grid-cols-2' : 'grid-cols-1')}>
              {learning ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    disabled={isPending}
                    onClick={() => handleCreateGeneralInvite('teacher')}
                  >
                    <ChalkboardTeacherIcon />
                    {t('detail.invites.createTeacher')}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    disabled={isPending}
                    onClick={() => handleCreateGeneralInvite('student')}
                  >
                    <StudentIcon />
                    {t('detail.invites.createStudent')}
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  size="lg"
                  disabled={isPending}
                  onClick={() => handleCreateGeneralInvite('member')}
                >
                  <UsersThreeIcon />
                  {t('detail.invites.createMember')}
                </Button>
              )}
            </div>
          </div>

          <h3 className="px-4 pb-1 pt-6 text-start text-name font-semibold text-ink">
            {t('detail.invites.listTitle')}
          </h3>
          {invites.length === 0 ? (
            <EmptyState icon={LinkSimpleIcon} title={t('detail.invites.empty')} className="py-8" />
          ) : (
            <ul>
              {invites.map((inv) => {
                const isUsed = Boolean(
                  inv.used_at && (inv.role === 'parent' || inv.role === 'teacher'),
                )
                const isExpired = Boolean(
                  inv.expires_at && new Date(inv.expires_at).getTime() < Date.now(),
                )
                const active = !isUsed && !isExpired
                const statusLabel = isUsed
                  ? t('detail.invites.used')
                  : isExpired
                    ? t('detail.invites.expired')
                    : t('detail.invites.active')

                return (
                  <li key={inv.code} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-tint text-ink">
                      <LinkSimpleIcon aria-hidden="true" className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1 text-start">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-name font-semibold text-ink">
                          {inv.student_name
                            ? t('detail.invites.forStudent', { student: inv.student_name })
                            : t(`roles.${inv.role}`)}
                        </span>
                        <MetaChip className={cn('h-5 px-2', active && 'border-transparent bg-fill text-ink')}>
                          {statusLabel}
                        </MetaChip>
                      </div>
                      <p dir="ltr" className="mt-0.5 truncate text-start font-mono text-meta text-ink-2">
                        {buildJoinUrl(inv.code).replace(/^https?:\/\//, '')}
                      </p>
                    </div>
                    {active && (
                      <>
                        <Button
                          asChild
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t('detail.invites.whatsapp')}
                        >
                          <a
                            href={buildWhatsAppShareUrl(
                              inviteText(inv.role, inv.student_name),
                              buildJoinUrl(inv.code),
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <WhatsappLogoIcon />
                          </a>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleCopy(inv.code)}
                          aria-label={t('detail.invites.copy')}
                        >
                          {copiedCode === inv.code ? <CheckIcon /> : <CopyIcon />}
                        </Button>
                      </>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={isPending}
                      onClick={() => handleRevokeInvite(inv.code)}
                      aria-label={t('detail.invites.revoke')}
                      className="text-destructive hover:text-destructive"
                    >
                      <TrashIcon />
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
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
            <div className="flex flex-col gap-1.5 text-start">
              <label htmlFor="rename-student-input" className="text-small font-medium text-ink">
                {t('detail.students.nameLabel')}
              </label>
              <Input
                id="rename-student-input"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                required
                maxLength={120}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setRenamingStudent(null)}>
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
            <div className="flex flex-col gap-3">
              <Button asChild size="lg" className="w-full">
                <a
                  href={buildWhatsAppShareUrl(shareText, shareUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WhatsappLogoIcon className="size-5" />
                  {t('detail.invites.whatsapp')}
                </a>
              </Button>
              <div className="flex items-center gap-2">
                <Input readOnly dir="ltr" value={shareUrl} className="font-mono text-meta" onFocus={(e) => e.currentTarget.select()} />
                <Button
                  type="button"
                  variant="secondary"
                  className="h-11 shrink-0 md:h-10"
                  onClick={() => handleCopy(shareDialog.code)}
                >
                  {copiedCode === shareDialog.code ? <CheckIcon /> : <CopyIcon />}
                  {t('detail.invites.copy')}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

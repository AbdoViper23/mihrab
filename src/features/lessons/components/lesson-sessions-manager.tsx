'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowSquareOutIcon, FileTextIcon, LinkSimpleIcon, PencilSimpleIcon, PlayCircleIcon, PlusIcon, TrashIcon, UploadSimpleIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { LessonSessionWithResources, ResourceRow } from '@/core/lessons'
import { detectResourceProvider } from '@/core/library'
import { isAllowedLessonFile, MAX_LESSON_FILE_BYTES } from '@/core/schemas/library'
import {
  attachResourceLinkAction,
  createLessonSessionAction,
  deleteLessonSessionAction,
  deleteResourceAction,
  updateLessonSessionAction,
  uploadLessonFileAction,
} from '@/features/lessons/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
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

export interface ManagedResource extends ResourceRow {
  resolvedUrl: string | null
}

export interface ManagedSession extends Omit<LessonSessionWithResources, 'resources'> {
  resources: ManagedResource[]
}

interface LessonSessionsManagerProps {
  mosqueId: string
  seriesId: string
  sessions: ManagedSession[]
}

function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10)
}

export function LessonSessionsManager({
  mosqueId,
  seriesId,
  sessions,
}: LessonSessionsManagerProps) {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations('lessons')
  const [isPending, startTransition] = useTransition()

  // Session create/edit dialog
  const [sessionDialogOpen, setSessionDialogOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<ManagedSession | null>(null)
  const [sessionDate, setSessionDate] = useState(todayDateInput())
  const [sessionTitle, setSessionTitle] = useState('')
  const [sessionSummary, setSessionSummary] = useState('')

  // Attach recording / link dialog
  const [linkSessionId, setLinkSessionId] = useState<string | null>(null)
  const [linkTitle, setLinkTitle] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [linkKind, setLinkKind] = useState<'recording' | 'link'>('recording')

  // Upload file dialog
  const [uploadSessionId, setUploadSessionId] = useState<string | null>(null)
  const [fileTitle, setFileTitle] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  function openNewSession() {
    setEditingSession(null)
    setSessionDate(todayDateInput())
    setSessionTitle('')
    setSessionSummary('')
    setSessionDialogOpen(true)
  }

  function openEditSession(session: ManagedSession) {
    setEditingSession(session)
    setSessionDate(session.session_date)
    setSessionTitle(session.title ?? '')
    setSessionSummary(session.summary ?? '')
    setSessionDialogOpen(true)
  }

  function handleSaveSession(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const payload = {
        session_date: sessionDate,
        title: sessionTitle,
        summary: sessionSummary,
      }
      const res = editingSession
        ? await updateLessonSessionAction(editingSession.id, seriesId, payload)
        : await createLessonSessionAction(seriesId, payload)

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      toast.success(
        editingSession
          ? t('manage.sessionsManager.sessionUpdated')
          : t('manage.sessionsManager.sessionCreated'),
      )
      setSessionDialogOpen(false)
      router.refresh()
    })
  }

  function handleDeleteSession(sessionId: string) {
    startTransition(async () => {
      const res = await deleteLessonSessionAction(sessionId, seriesId)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('manage.sessionsManager.sessionDeleted'))
      router.refresh()
    })
  }

  function openLinkDialog(sessionId: string) {
    setLinkSessionId(sessionId)
    setLinkTitle('')
    setLinkUrl('')
    setLinkKind('recording')
  }

  function handleAttachLink(e: React.FormEvent) {
    e.preventDefault()
    if (!linkSessionId) return
    startTransition(async () => {
      const res = await attachResourceLinkAction(seriesId, linkSessionId, {
        title: linkTitle,
        url: linkUrl,
        kind: linkKind,
      })

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      toast.success(t('manage.sessionsManager.resourceAdded'))
      setLinkSessionId(null)
      router.refresh()
    })
  }

  function openUploadDialog(sessionId: string) {
    setUploadSessionId(sessionId)
    setFileTitle('')
    setSelectedFile(null)
  }

  function handleUploadFile(e: React.FormEvent) {
    e.preventDefault()
    if (!uploadSessionId || !selectedFile) return

    if (selectedFile.size > MAX_LESSON_FILE_BYTES) {
      toast.error(t('manage.sessionsManager.fileTooLarge'))
      return
    }
    if (!isAllowedLessonFile(selectedFile.name, selectedFile.type)) {
      toast.error(t('manage.sessionsManager.fileTypeInvalid'))
      return
    }

    const formData = new FormData()
    formData.set('mosqueId', mosqueId)
    formData.set('seriesId', seriesId)
    formData.set('sessionId', uploadSessionId)
    formData.set('title', fileTitle || selectedFile.name)
    formData.set('file', selectedFile)

    startTransition(async () => {
      const res = await uploadLessonFileAction(formData)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('manage.sessionsManager.fileUploaded'))
      setUploadSessionId(null)
      router.refresh()
    })
  }

  function handleDeleteResource(resourceId: string) {
    startTransition(async () => {
      const res = await deleteResourceAction(resourceId, seriesId)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('manage.sessionsManager.resourceDeleted'))
      router.refresh()
    })
  }

  const detectedProvider = linkUrl.trim() ? detectResourceProvider(linkUrl.trim()) : null

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-start">
          <h2 className="text-lg font-semibold text-foreground">
            {t('manage.sessionsManager.title')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('manage.sessionsManager.subtitle')}
          </p>
        </div>

        <Button type="button" size="sm" onClick={openNewSession}>
          <PlusIcon className="size-4" />
          <span>{t('manage.sessionsManager.addSession')}</span>
        </Button>
      </div>

      {sessions.length === 0 ? (
        <section className="border-b border-line last:border-b-0">
          <div className="flex flex-col items-start gap-3 py-8 text-start">
            <p className="text-sm text-muted-foreground">{t('manage.sessionsManager.empty')}</p>
            <Button type="button" size="sm" onClick={openNewSession}>
              <PlusIcon className="size-4" />
              <span>{t('manage.sessionsManager.addSession')}</span>
            </Button>
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-4">
          {sessions.map((session) => {
            const formattedDate = new Intl.DateTimeFormat(locale, {
              dateStyle: 'medium',
              timeZone: 'UTC',
            }).format(new Date(`${session.session_date}T00:00:00Z`))

            return (
              <section key={session.id} className="border-b border-line last:border-b-0">
                <div className="flex flex-col py-4 text-start gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-xs font-medium text-primary">{formattedDate}</span>
                      <h3 className="text-heading font-semibold leading-snug text-ink">
                        {session.title || formattedDate}
                      </h3>
                      {session.summary && (
                        <p className="text-small text-ink-2 whitespace-pre-line">
                          {session.summary}
                        </p>
                      )}
                    </div>

                    <div className="-me-2 flex shrink-0 items-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('manage.sessionsManager.editSession')}
                        title={t('manage.sessionsManager.editSession')}
                        onClick={() => openEditSession(session)}
                      >
                        <PencilSimpleIcon />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isPending}
                        aria-label={t('manage.sessionsManager.deleteSession')}
                        title={t('manage.sessionsManager.deleteSession')}
                        onClick={() => handleDeleteSession(session.id)}
                        className="text-destructive hover:text-destructive"
                      >
                        <TrashIcon />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="pb-5 flex flex-col gap-3">
                  {session.resources.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {t('manage.sessionsManager.noResources')}
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {session.resources.map((resource) => {
                        const Icon =
                          resource.kind === 'recording'
                            ? PlayCircleIcon
                            : resource.kind === 'file'
                              ? FileTextIcon
                              : LinkSimpleIcon

                        return (
                          <div
                            key={resource.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary/30 px-3 py-2.5"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <Icon className="size-4 shrink-0 text-primary" />
                              <div className="flex min-w-0 flex-col gap-0.5 text-start">
                                <span className="truncate text-sm font-medium text-foreground">
                                  {resource.title}
                                </span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge variant="secondary">
                                    {t(`resources.${resource.kind}`)}
                                  </Badge>
                                  {resource.provider && (
                                    <Badge variant="outline">
                                      {t(`resources.providers.${resource.provider}`)}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {resource.resolvedUrl && (
                                <Button asChild variant="outline" size="sm">
                                  <a
                                    href={resource.resolvedUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <ArrowSquareOutIcon className="size-3.5" />
                                    <span>{t('resources.openLink')}</span>
                                  </a>
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isPending}
                                onClick={() => handleDeleteResource(resource.id)}
                                className="text-destructive hover:text-destructive"
                              >
                                <TrashIcon className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openLinkDialog(session.id)}
                    >
                      <PlayCircleIcon className="size-4" />
                      <span>{t('manage.sessionsManager.attachRecording')}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openUploadDialog(session.id)}
                    >
                      <UploadSimpleIcon className="size-4" />
                      <span>{t('manage.sessionsManager.uploadFile')}</span>
                    </Button>
                  </div>
                </div>
              </section>
            )
          })}
        </div>
      )}

      {/* Session Add/Edit Dialog */}
      <Dialog open={sessionDialogOpen} onOpenChange={setSessionDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="text-start">
            <DialogTitle>
              {editingSession
                ? t('manage.sessionsManager.editSession')
                : t('manage.sessionsManager.addSession')}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveSession} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="session-date">{t('manage.sessionsManager.dateLabel')} *</Label>
              <Input
                id="session-date"
                type="date"
                required
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="session-title">{t('manage.sessionsManager.titleLabel')}</Label>
              <Input
                id="session-title"
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder={t('manage.sessionsManager.titlePlaceholder')}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="session-summary">{t('manage.sessionsManager.summaryLabel')}</Label>
              <Textarea
                id="session-summary"
                rows={3}
                value={sessionSummary}
                onChange={(e) => setSessionSummary(e.target.value)}
                placeholder={t('manage.sessionsManager.summaryPlaceholder')}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSessionDialogOpen(false)}
                disabled={isPending}
              >
                {t('manage.cancel')}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? t('manage.saving') : t('manage.save')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Attach Recording / Link Dialog */}
      <Dialog open={Boolean(linkSessionId)} onOpenChange={(open) => !open && setLinkSessionId(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="text-start">
            <DialogTitle>{t('manage.sessionsManager.attachRecording')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAttachLink} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>{t('manage.sessionsManager.resourceKind')}</Label>
              <Select
                value={linkKind}
                onValueChange={(v) => setLinkKind(v as 'recording' | 'link')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recording">{t('resources.recording')}</SelectItem>
                  <SelectItem value="link">{t('resources.link')}</SelectItem>
                </SelectContent>
              </Select>
              {linkKind === 'recording' && (
                <p className="text-xs text-muted-foreground">
                  {t('manage.sessionsManager.recordingNotifyHint')}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="resource-title">{t('manage.sessionsManager.resourceTitle')} *</Label>
              <Input
                id="resource-title"
                required
                minLength={2}
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder={t('manage.sessionsManager.resourceTitlePlaceholder')}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="resource-url">{t('manage.sessionsManager.resourceUrl')} *</Label>
              <Input
                id="resource-url"
                type="url"
                required
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder={t('manage.sessionsManager.resourceUrlPlaceholder')}
              />
              {detectedProvider && (
                <p className="text-xs font-medium text-primary">
                  {t('manage.sessionsManager.detectedProvider', {
                    provider: t(`resources.providers.${detectedProvider}`),
                  })}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLinkSessionId(null)}
                disabled={isPending}
              >
                {t('manage.cancel')}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? t('manage.saving') : t('manage.sessionsManager.attachSubmit')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Upload File Dialog */}
      <Dialog
        open={Boolean(uploadSessionId)}
        onOpenChange={(open) => !open && setUploadSessionId(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="text-start">
            <DialogTitle>{t('manage.sessionsManager.uploadFile')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUploadFile} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="file-title">{t('manage.sessionsManager.resourceTitle')} *</Label>
              <Input
                id="file-title"
                required
                minLength={2}
                value={fileTitle}
                onChange={(e) => setFileTitle(e.target.value)}
                placeholder={t('manage.sessionsManager.resourceTitlePlaceholder')}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lesson-file-input">{t('manage.sessionsManager.fileLabel')} *</Label>
              <Input
                id="lesson-file-input"
                type="file"
                required
                accept=".pdf,.pptx,.docx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null
                  setSelectedFile(f)
                  if (f && !fileTitle) {
                    setFileTitle(f.name.replace(/\.[^.]+$/, ''))
                  }
                }}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setUploadSessionId(null)}
                disabled={isPending}
              >
                {t('manage.cancel')}
              </Button>
              <Button type="submit" disabled={isPending || !selectedFile}>
                {isPending
                  ? t('manage.sessionsManager.uploading')
                  : t('manage.sessionsManager.uploadSubmit')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

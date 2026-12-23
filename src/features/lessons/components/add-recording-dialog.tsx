'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  FileAudioIcon,
  HeadphonesIcon,
  UploadSimpleIcon,
  VideoCameraIcon,
  WarningCircleIcon,
  XIcon,
  YoutubeLogoIcon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { youtubeThumbnail } from '@/core/lessons'
import { detectResourceProvider } from '@/core/library'
import {
  AUDIO_ACCEPT,
  formatClock,
  formatMegabytes,
  isAllowedAudioFile,
  isVideoFile,
  MAX_AUDIO_BYTES,
} from '@/core/media'
import { attachResourceLinkAction, createUploadedRecordingAction } from '@/features/lessons/actions'
import { audioUploadErrorCode, uploadLessonAudio, type AudioUpload } from '@/features/lessons/upload-audio'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

type Tab = 'audio' | 'video'
type Phase = { kind: 'idle' } | { kind: 'uploading'; progress: number } | { kind: 'publishing' }

interface AddRecordingDialogProps {
  mosqueId: string
  seriesId: string
  /** The session the recording belongs to; null closes the dialog. */
  sessionId: string | null
  onClose: () => void
}

const MAX_LABEL = formatMegabytes(MAX_AUDIO_BYTES)

/**
 * "Add recording": an audio file the mosque uploads (straight from the phone to storage,
 * with progress), or a YouTube link for video. Saving either notifies the followers.
 */
export function AddRecordingDialog({ mosqueId, seriesId, sessionId, onClose }: AddRecordingDialogProps) {
  const t = useTranslations('lessons.manage.recordingDialog')
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)
  const uploadRef = useRef<AudioUpload | null>(null)

  const [tab, setTab] = useState<Tab>('audio')
  const [file, setFile] = useState<File | null>(null)
  const [duration, setDuration] = useState<number | null>(null)
  const [videoPicked, setVideoPicked] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const busy = phase.kind !== 'idle'

  // Fresh dialog for every session it opens on.
  useEffect(() => {
    if (!sessionId) return
    setTab('audio')
    setFile(null)
    setDuration(null)
    setVideoPicked(false)
    setFileError(null)
    setTitle('')
    setUrl('')
    setPhase({ kind: 'idle' })
  }, [sessionId])

  // Read the duration from the file's metadata (shown next to the size).
  useEffect(() => {
    if (!file) return
    const objectUrl = URL.createObjectURL(file)
    const probe = new Audio()
    probe.preload = 'metadata'
    probe.onloadedmetadata = () => setDuration(Number.isFinite(probe.duration) ? probe.duration : null)
    probe.src = objectUrl
    return () => {
      probe.removeAttribute('src')
      URL.revokeObjectURL(objectUrl)
    }
  }, [file])

  function pickFile(picked: File | null) {
    setFileError(null)
    setVideoPicked(false)
    setDuration(null)
    if (!picked) {
      setFile(null)
      return
    }
    if (isVideoFile(picked.name, picked.type)) {
      setFile(null)
      setVideoPicked(true)
      return
    }
    if (!isAllowedAudioFile(picked.name, picked.type)) {
      setFile(null)
      setFileError(t('errors.type'))
      return
    }
    if (picked.size > MAX_AUDIO_BYTES) {
      setFile(null)
      setFileError(t('errors.tooLarge', { max: MAX_LABEL }))
      return
    }
    setFile(picked)
    if (!title) setTitle(picked.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim())
  }

  function close() {
    uploadRef.current?.abort()
    onClose()
  }

  function errorMessage(code: string): string {
    switch (code) {
      case 'tooLarge':
        return t('errors.tooLarge', { max: MAX_LABEL })
      case 'type':
      case 'auth':
      case 'network':
      case 'missing':
      case 'title':
      case 'invalid':
        return t(`errors.${code}`)
      default:
        return t('errors.failed')
    }
  }

  async function submitAudio(e: React.FormEvent) {
    e.preventDefault()
    if (!sessionId || !file || busy) return
    if (title.trim().length < 2) {
      toast.error(t('errors.title'))
      return
    }

    setPhase({ kind: 'uploading', progress: 0 })
    const upload = uploadLessonAudio({ mosqueId, seriesId, file }, (progress) =>
      setPhase((p) => (p.kind === 'uploading' ? { kind: 'uploading', progress } : p)),
    )
    uploadRef.current = upload

    let path: string
    try {
      path = await upload.done
    } catch (err) {
      const code = audioUploadErrorCode(err)
      setPhase({ kind: 'idle' })
      if (code !== 'aborted') toast.error(errorMessage(code))
      return
    } finally {
      uploadRef.current = null
    }

    setPhase({ kind: 'publishing' })
    const res = await createUploadedRecordingAction(seriesId, sessionId, { title: title.trim(), storagePath: path })
    if (!res.ok) {
      // The row was refused: remove the file we just uploaded.
      void createClient().storage.from('lesson-files').remove([path])
      setPhase({ kind: 'idle' })
      toast.error(errorMessage(res.error))
      return
    }
    setPhase({ kind: 'idle' })
    toast.success(t('published'))
    onClose()
    router.refresh()
  }

  async function submitVideo(e: React.FormEvent) {
    e.preventDefault()
    if (!sessionId || busy) return
    setPhase({ kind: 'publishing' })
    const res = await attachResourceLinkAction(seriesId, sessionId, {
      title: title.trim(),
      url: url.trim(),
      kind: 'recording',
    })
    setPhase({ kind: 'idle' })
    if (!res.ok) {
      toast.error(res.error)
      return
    }
    toast.success(t('published'))
    onClose()
    router.refresh()
  }

  const trimmedUrl = url.trim()
  const isHttp = /^https?:\/\/\S+$/i.test(trimmedUrl)
  const isYouTube = isHttp && detectResourceProvider(trimmedUrl) === 'youtube'
  const thumb = isYouTube ? youtubeThumbnail(trimmedUrl) : null
  const percent = phase.kind === 'uploading' ? Math.round(phase.progress * 100) : 0

  return (
    // While uploading, an outside tap / Escape / the X does nothing: only "Cancel upload" stops it.
    <Dialog open={Boolean(sessionId)} onOpenChange={(open) => !open && !busy && close()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-start">
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('notifyHint')}</DialogDescription>
        </DialogHeader>

        {/* Audio file | YouTube video */}
        <div role="tablist" aria-label={t('title')} className="grid min-w-0 grid-cols-2 gap-1 rounded-xl bg-fill p-1">
          {(
            [
              { key: 'audio', label: t('tabAudio'), icon: HeadphonesIcon },
              { key: 'video', label: t('tabVideo'), icon: YoutubeLogoIcon },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              disabled={busy}
              onClick={() => setTab(key)}
              className={cn(
                'flex h-10 items-center justify-center gap-2 rounded-lg text-small font-semibold transition-colors disabled:opacity-60',
                tab === key ? 'bg-background text-ink shadow-sm' : 'text-ink-2 hover:text-ink',
              )}
            >
              <Icon weight={tab === key ? 'fill' : 'regular'} className="size-[18px]" />
              {label}
            </button>
          ))}
        </div>

        {tab === 'audio' ? (
          <form onSubmit={submitAudio} className="flex min-w-0 flex-col gap-4">
            <input
              ref={fileInput}
              type="file"
              accept={AUDIO_ACCEPT}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                pickFile(e.target.files?.[0] ?? null)
                e.target.value = ''
              }}
            />

            {file ? (
              <div className="flex items-center gap-3 rounded-xl border border-line bg-muted/40 p-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-hero text-gold">
                  <FileAudioIcon weight="fill" className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <FileName name={file.name} />
                  <span className="text-meta text-ink-2" dir="ltr">
                    {[duration ? formatClock(duration) : null, formatMegabytes(file.size)].filter(Boolean).join(' · ')}
                  </span>
                </div>
                {!busy && (
                  <>
                    <Button type="button" variant="ghost" size="sm" onClick={() => fileInput.current?.click()}>
                      {t('change')}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t('remove')}
                      onClick={() => pickFile(null)}
                    >
                      <XIcon className="size-[18px]" />
                    </Button>
                  </>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line px-4 py-7 text-center transition-colors hover:border-ink-2 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="grid size-12 place-items-center rounded-full bg-hero text-gold">
                  <UploadSimpleIcon weight="bold" className="size-6" />
                </span>
                <span className="text-name font-semibold text-ink">{t('pick')}</span>
                <span className="text-meta text-ink-2">{t('pickHint', { max: MAX_LABEL })}</span>
              </button>
            )}

            {fileError && (
              <p role="alert" className="flex items-start gap-2 text-small text-destructive">
                <WarningCircleIcon className="mt-0.5 size-4 shrink-0" />
                {fileError}
              </p>
            )}

            {videoPicked && (
              <div role="alert" className="flex gap-3 rounded-xl bg-muted p-3">
                <VideoCameraIcon className="mt-0.5 size-5 shrink-0 text-ink" />
                <div className="flex flex-col items-start gap-1.5">
                  <p className="text-small font-semibold text-ink">{t('videoTitle')}</p>
                  <p className="text-meta text-ink-2">{t('videoBody')}</p>
                  <Button type="button" size="sm" variant="outline" className="mt-1" onClick={() => setTab('video')}>
                    <YoutubeLogoIcon className="size-4" />
                    {t('videoAction')}
                  </Button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="recording-title">{t('titleLabel')} *</Label>
              <Input
                id="recording-title"
                required
                minLength={2}
                maxLength={200}
                dir="auto"
                disabled={busy}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('titlePlaceholder')}
              />
            </div>

            {phase.kind === 'uploading' && (
              <div className="flex flex-col gap-1.5" aria-live="polite">
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  className="h-2 overflow-hidden rounded-full bg-fill"
                >
                  <div className="h-full rounded-full bg-gold transition-[width] duration-200" style={{ width: `${percent}%` }} />
                </div>
                <p className="text-meta text-ink-2">{t('uploadingProgress', { percent })}</p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              {phase.kind === 'uploading' ? (
                <Button type="button" variant="outline" onClick={() => uploadRef.current?.abort()}>
                  {t('cancelUpload')}
                </Button>
              ) : (
                <Button type="button" variant="outline" onClick={close} disabled={busy}>
                  {/* reuse the manage "Cancel" wording */}
                  <CancelLabel />
                </Button>
              )}
              <Button type="submit" disabled={!file || busy}>
                {phase.kind === 'publishing'
                  ? t('publishing')
                  : phase.kind === 'uploading'
                    ? t('uploadingProgress', { percent })
                    : t('upload')}
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={submitVideo} className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="recording-url">{t('urlLabel')} *</Label>
              <Input
                id="recording-url"
                type="url"
                inputMode="url"
                dir="ltr"
                required
                disabled={busy}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={t('urlPlaceholder')}
              />
              <p className="text-meta text-ink-2">
                {isHttp && !isYouTube ? t('notYouTube') : t('urlHint')}
              </p>
            </div>

            {thumb && (
              <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-muted">
                <Image src={thumb} alt="" fill sizes="480px" className="object-cover" />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="recording-video-title">{t('titleLabel')} *</Label>
              <Input
                id="recording-video-title"
                required
                minLength={2}
                maxLength={200}
                dir="auto"
                disabled={busy}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('titlePlaceholder')}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={close} disabled={busy}>
                <CancelLabel />
              </Button>
              <Button type="submit" disabled={busy || !isHttp || title.trim().length < 2}>
                {busy ? t('publishing') : t('saveVideo')}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** "درس التفسير 5.mp3" without the bidi algorithm turning it into "mp3.5 …". */
function FileName({ name }: { name: string }) {
  const dot = name.lastIndexOf('.')
  const stem = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot) : ''
  return (
    <span className="flex min-w-0 text-small font-medium text-ink">
      <bdi className="min-w-0 truncate">{stem}</bdi>
      {ext && (
        <span dir="ltr" className="shrink-0 text-ink-2">
          {ext}
        </span>
      )}
    </span>
  )
}

function CancelLabel() {
  const t = useTranslations('lessons.manage')
  return <>{t('cancel')}</>
}

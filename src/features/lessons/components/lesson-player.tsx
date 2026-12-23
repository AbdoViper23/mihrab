'use client'

import { useSyncExternalStore } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowSquareOutIcon, PlayIcon, SpeakerHighIcon } from '@phosphor-icons/react'
import { getYouTubeEmbedUrl } from '@/core/lessons'
import { isAudioUrl } from '@/core/media'
import { MediaThumb } from '@/components/social/media-thumb'
import { cn } from '@/lib/utils'
import { AudioPlayer } from './audio-player'

export interface PlayableRecording {
  id: string
  title: string
  /** The recording link (YouTube or any other provider). */
  url: string | null
}

// The selected recording, shared by the player at the top of the lesson page and the play
// buttons in the sessions list further down (they are separate client islands). Scoped to
// the series, so opening another lesson starts from that lesson's own recording.
let current: { scope: string; recording: PlayableRecording } | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function select(scope: string, recording: PlayableRecording) {
  current = { scope, recording }
  listeners.forEach((l) => l())
}

function useCurrent(scope: string, initial: PlayableRecording | null): PlayableRecording | null {
  return useSyncExternalStore(
    subscribe,
    () => (current?.scope === scope ? current.recording : initial),
    () => initial,
  )
}

interface LessonPlayerProps {
  /** The series id (scopes the selection). */
  seriesId: string
  /** The `?r=` recording or the latest one; null when the lesson has none. */
  initial: PlayableRecording | null
  /** Mosque name, for the lock-screen controls of audio recordings. */
  artist?: string
}

/**
 * Player for the selected recording: the audio player for files the mosque uploaded,
 * YouTube (privacy-enhanced embed) for video. Other providers get the branded tile with an
 * "Open recording" link; no recording at all gets a quiet tile.
 */
export function LessonPlayer({ seriesId, initial, artist }: LessonPlayerProps) {
  const t = useTranslations('lessons.page')
  const recording = useCurrent(seriesId, initial)
  const audio = recording?.url && isAudioUrl(recording.url) ? recording.url : null
  const embed = !audio && recording?.url ? getYouTubeEmbedUrl(recording.url) : null

  return (
    <div id="player" className="scroll-mt-14 md:px-4">
      <div
        className={cn(
          'relative w-full overflow-hidden bg-hero md:rounded-xl',
          // Audio needs less height than a video frame.
          audio ? 'aspect-[16/10] sm:aspect-[16/7]' : 'aspect-video',
        )}
      >
        {audio && recording ? (
          <AudioPlayer id={recording.id} src={audio} title={recording.title} artist={artist} />
        ) : embed ? (
          <iframe
            key={recording?.id}
            src={embed}
            title={recording?.title ?? ''}
            className="absolute inset-0 size-full border-0"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <>
            <MediaThumb url={null} alt={recording?.title ?? t('noRecording')} />
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 bg-gradient-to-t from-black/50 to-transparent px-4 pb-4 pt-10 text-center text-ivory">
              {recording?.url ? (
                <a
                  href={recording.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gold px-4 text-small font-semibold text-brand-navy transition-colors hover:bg-[#e0ad24]"
                >
                  <ArrowSquareOutIcon className="size-[18px]" />
                  <span>{t('openRecording')}</span>
                </a>
              ) : (
                <>
                  <span className="text-name font-semibold">{t('noRecording')}</span>
                  <span className="text-meta text-ivory/75">{t('noRecordingBody')}</span>
                </>
              )}
            </div>
          </>
        )}
      </div>
      {recording && (
        <p className="flex items-center gap-1.5 px-4 pt-2 text-meta text-ink-2 md:px-0">
          <SpeakerHighIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="shrink-0">{t('nowPlaying')}</span>
          <span aria-hidden="true">·</span>
          <bdi className="min-w-0 truncate font-medium text-ink">{recording.title}</bdi>
        </p>
      )}
    </div>
  )
}

/** Plays a recording in the LessonPlayer above (and keeps `?r=` in the URL for sharing). */
export function PlayRecordingButton({
  seriesId,
  recording,
  initialId,
  className,
}: {
  seriesId: string
  recording: PlayableRecording
  /** Id of the recording the player starts with, so the right row shows "Playing". */
  initialId: string | null
  className?: string
}) {
  const t = useTranslations('lessons.page')
  const selected = useCurrent(seriesId, null)
  const playing = (selected?.id ?? initialId) === recording.id

  function onClick() {
    select(seriesId, recording)
    try {
      const url = new URL(window.location.href)
      url.searchParams.set('r', recording.id)
      window.history.replaceState(window.history.state, '', url)
    } catch {
      // URL sync is a nicety.
    }
    document.getElementById('player')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={playing}
      aria-label={t('play', { title: recording.title })}
      className={cn(
        'group relative block w-28 shrink-0 overflow-hidden rounded-[8px] shadow-[inset_0_0_0_1px_var(--line)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
        className,
      )}
    >
      <MediaThumb url={recording.url} alt="" sizes="112px" />
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 grid place-items-center transition-colors',
          playing ? 'bg-ink/60' : 'bg-black/10 group-hover:bg-black/25',
        )}
      >
        {playing ? (
          <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-semibold text-brand-navy">
            {t('playing')}
          </span>
        ) : (
          <span className="grid size-8 place-items-center rounded-full bg-[rgb(16_22_36/0.42)] text-white backdrop-blur-md">
            <PlayIcon weight="fill" className="size-3.5" />
          </span>
        )}
      </span>
    </button>
  )
}

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  ArrowClockwiseIcon,
  ArrowCounterClockwiseIcon,
  DownloadSimpleIcon,
  PauseIcon,
  PlayIcon,
} from '@phosphor-icons/react'
import { audioDownloadUrl, formatClock } from '@/core/media'
import { cn } from '@/lib/utils'

const SPEEDS = [1, 1.25, 1.5, 1.75, 2, 0.75] as const
const SKIP_SECONDS = 15
/** Waveform bars (decorative, fixed so SSR and client match). */
const BARS = [
  0.3, 0.5, 0.42, 0.7, 0.55, 0.85, 0.62, 0.38, 0.6, 0.8, 0.48, 0.72, 0.28, 0.58, 0.9, 0.44, 0.66, 0.52, 0.34, 0.78,
  0.5, 0.64, 0.4, 0.3, 0.56, 0.74, 0.46, 0.88, 0.6, 0.36, 0.7, 0.5, 0.42, 0.82, 0.58, 0.32, 0.68, 0.54, 0.4, 0.26,
]

interface AudioPlayerProps {
  /** Recording id: keys the saved listening position. */
  id: string
  src: string
  title: string
  /** Shown on the lock screen / notification (Media Session). */
  artist?: string
}

function positionKey(id: string) {
  return `mihrab:audio-pos:${id}`
}

/**
 * Player for a lesson recording the mosque uploaded. Built for long lectures on a phone:
 * big play button, ±15 s, speed, lock-screen controls, and it resumes where you stopped
 * (position kept on this device).
 */
export function AudioPlayer({ id, src, title, artist }: AudioPlayerProps) {
  const t = useTranslations('lessons.player')
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [speedIndex, setSpeedIndex] = useState(0)
  const speedIndexRef = useRef(0)
  const lastSaved = useRef(0)

  const savePosition = useCallback(
    (time: number, total: number) => {
      try {
        // Near the end counts as finished: start over next time.
        if (total > 0 && time > total - 20) localStorage.removeItem(positionKey(id))
        else if (time > 15) localStorage.setItem(positionKey(id), String(Math.floor(time)))
      } catch {
        // Private mode / storage full: resuming is a nicety.
      }
    },
    [id],
  )

  /** Duration, speed, and the saved position once the file's metadata is known. */
  const onMetadata = useCallback(
    (audio: HTMLAudioElement) => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0)
      audio.playbackRate = SPEEDS[speedIndexRef.current]
      try {
        const saved = Number(localStorage.getItem(positionKey(id)))
        if (saved > 15 && (!Number.isFinite(audio.duration) || saved < audio.duration - 20)) {
          audio.currentTime = saved
          setCurrent(saved)
        }
      } catch {
        // ignore
      }
    },
    [id],
  )

  // New recording: reset the UI (the <audio> element is keyed by id). The server-rendered
  // element can load its metadata before React attaches onLoadedMetadata, so catch up here.
  useEffect(() => {
    setPlaying(false)
    setCurrent(0)
    setDuration(0)
    const audio = audioRef.current
    if (audio && audio.readyState >= HTMLMediaElement.HAVE_METADATA) onMetadata(audio)
  }, [id, onMetadata])

  const toggle = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) void audio.play().catch(() => setPlaying(false))
    else audio.pause()
  }, [])

  const skip = useCallback((delta: number) => {
    const audio = audioRef.current
    if (!audio) return
    const total = Number.isFinite(audio.duration) ? audio.duration : Infinity
    audio.currentTime = Math.max(0, Math.min(audio.currentTime + delta, total))
  }, [])

  // Lock screen / headphones controls.
  useEffect(() => {
    if (!('mediaSession' in navigator) || !playing) return
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist: artist ?? '',
      artwork: [{ src: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
    })
    navigator.mediaSession.setActionHandler('play', () => void audioRef.current?.play())
    navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause())
    navigator.mediaSession.setActionHandler('seekbackward', () => skip(-SKIP_SECONDS))
    navigator.mediaSession.setActionHandler('seekforward', () => skip(SKIP_SECONDS))
    return () => {
      for (const action of ['play', 'pause', 'seekbackward', 'seekforward'] as const) {
        navigator.mediaSession.setActionHandler(action, null)
      }
    }
  }, [playing, title, artist, skip])

  const speed = SPEEDS[speedIndex]
  const progress = duration > 0 ? current / duration : 0

  return (
    <div className="relative flex h-full w-full flex-col justify-between gap-3 bg-[linear-gradient(160deg,var(--hero-2),var(--hero))] p-4 text-ivory sm:p-5">
      <audio
        key={id}
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => onMetadata(e.currentTarget)}
        onTimeUpdate={(e) => {
          const audio = e.currentTarget
          setCurrent(audio.currentTime)
          if (Math.abs(audio.currentTime - lastSaved.current) >= 5) {
            lastSaved.current = audio.currentTime
            savePosition(audio.currentTime, audio.duration)
          }
        }}
        onPlay={() => setPlaying(true)}
        onPause={(e) => {
          setPlaying(false)
          savePosition(e.currentTarget.currentTime, e.currentTarget.duration)
        }}
        onEnded={() => {
          setPlaying(false)
          try {
            localStorage.removeItem(positionKey(id))
          } catch {
            // ignore
          }
        }}
      />

      {/* Waveform + seek. Time runs left to right in both languages (like YouTube). */}
      <div dir="ltr" className="relative flex min-h-0 flex-1 items-center">
        <div aria-hidden="true" className="flex h-[70%] max-h-24 w-full items-center justify-between gap-[2px]">
          {BARS.map((h, i) => (
            <span
              key={i}
              className={cn(
                'w-full max-w-[6px] rounded-full transition-colors',
                (i + 0.5) / BARS.length <= progress ? 'bg-gold' : 'bg-ivory/25',
              )}
              style={{ height: `${Math.round(h * 100)}%` }}
            />
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={1}
          value={Math.min(current, duration || 0)}
          disabled={!duration}
          aria-label={t('seek')}
          aria-valuetext={`${formatClock(current)} / ${formatClock(duration)}`}
          onChange={(e) => {
            const audio = audioRef.current
            if (!audio) return
            audio.currentTime = Number(e.target.value)
            setCurrent(audio.currentTime)
          }}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent opacity-0 disabled:cursor-default"
        />
      </div>

      <div dir="ltr" className="flex items-center justify-between text-meta tabular-nums text-ivory/80">
        <span>{formatClock(current)}</span>
        <span>{duration ? formatClock(duration) : '--:--'}</span>
      </div>

      {/* Controls: speed · −15 · play · +15 · download */}
      <div dir="ltr" className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            const next = (speedIndex + 1) % SPEEDS.length
            setSpeedIndex(next)
            speedIndexRef.current = next
            if (audioRef.current) audioRef.current.playbackRate = SPEEDS[next]
          }}
          aria-label={`${t('speed')}: ${speed}×`}
          className="h-9 min-w-14 rounded-full bg-ivory/10 px-3 text-small font-semibold tabular-nums transition-colors hover:bg-ivory/20"
        >
          {speed}×
        </button>

        <div className="flex items-center gap-3 sm:gap-5">
          <button
            type="button"
            onClick={() => skip(-SKIP_SECONDS)}
            aria-label={t('back15')}
            className="relative grid size-11 place-items-center rounded-full transition-colors hover:bg-ivory/10"
          >
            <ArrowCounterClockwiseIcon className="size-7" />
            <span className="absolute text-[9px] font-bold">15</span>
          </button>
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? t('pause') : t('play')}
            className="grid size-16 place-items-center rounded-full bg-gold text-brand-navy shadow-lg transition-transform active:scale-95"
          >
            {playing ? <PauseIcon weight="fill" className="size-7" /> : <PlayIcon weight="fill" className="size-7 translate-x-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => skip(SKIP_SECONDS)}
            aria-label={t('forward15')}
            className="relative grid size-11 place-items-center rounded-full transition-colors hover:bg-ivory/10"
          >
            <ArrowClockwiseIcon className="size-7" />
            <span className="absolute text-[9px] font-bold">15</span>
          </button>
        </div>

        <a
          href={audioDownloadUrl(src)}
          download
          // Cross-origin `download` is ignored by browsers: a new tab at worst, never the lesson tab.
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('download')}
          title={t('download')}
          className="grid size-9 place-items-center rounded-full bg-ivory/10 transition-colors hover:bg-ivory/20"
        >
          <DownloadSimpleIcon className="size-[18px]" />
        </a>
      </div>
    </div>
  )
}

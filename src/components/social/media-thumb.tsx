'use client'

import { useState } from 'react'
import Image from 'next/image'
import { HeadphonesIcon, PlayIcon } from '@phosphor-icons/react/dist/ssr'
import { youtubeThumbnail } from '@/core/lessons'
import { isAudioUrl } from '@/core/media'
import { BrandSymbol } from '@/components/shell/brand-mark'
import { cn } from '@/lib/utils'

export interface MediaThumbProps {
  /** The recording link (not a thumbnail URL). YouTube links get their thumbnail. */
  url: string | null
  alt: string
  aspect?: '16/9' | '3/4' | '1/1'
  /** Show the frosted play button. */
  play?: boolean
  /** Radius, borders etc. Media is square-cornered by default (edge-to-edge on mobile). */
  className?: string
  /** next/image `sizes`; defaults to the feed column width. */
  sizes?: string
  priority?: boolean
}

const ASPECT: Record<NonNullable<MediaThumbProps['aspect']>, string> = {
  '16/9': 'aspect-video',
  '3/4': 'aspect-[3/4]',
  '1/1': 'aspect-square',
}

/** Bar heights (0–1) of the decorative waveform on audio tiles: fixed, so SSR and client match. */
const WAVE = [0.35, 0.6, 0.45, 0.8, 0.55, 0.95, 0.7, 0.4, 0.65, 0.85, 0.5, 0.75, 0.3, 0.6, 0.9, 0.45, 0.7, 0.55, 0.35, 0.8, 0.5, 0.65, 0.4, 0.3]

/**
 * Recording thumbnail (YouTube hqdefault via next/image) with a branded navy tile as the
 * fallback for non-YouTube links, malformed URLs and images that fail to load. Audio files
 * the mosque uploaded get their own tile: a waveform and a headphones badge.
 */
export function MediaThumb({
  url,
  alt,
  aspect = '16/9',
  play = false,
  className,
  sizes = '(min-width: 768px) 630px, 100vw',
  priority,
}: MediaThumbProps) {
  const src = youtubeThumbnail(url)
  const audio = !src && isAudioUrl(url)
  const [failed, setFailed] = useState(false)
  const showImage = src && !failed
  const small = aspect !== '16/9'

  return (
    <div className={cn('relative w-full overflow-hidden bg-muted', ASPECT[aspect], className)}>
      {showImage ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          onError={() => setFailed(true)}
          // hqdefault is 4:3 with letterbox bars: cover crops them for 16:9; zoom for the rest.
          className={cn('object-cover', small && 'scale-[1.34]')}
        />
      ) : audio ? (
        <div
          role="img"
          aria-label={alt}
          className="@container absolute inset-0 bg-[linear-gradient(160deg,var(--hero-2),var(--hero))]"
        >
          <div
            aria-hidden="true"
            className={cn(
              'absolute inset-x-[10%] top-1/2 flex -translate-y-1/2 items-center justify-between',
              small ? 'h-1/3' : 'h-[38%]',
            )}
          >
            {WAVE.map((h, i) => (
              <span
                key={i}
                className="w-[2.2%] rounded-full bg-gold/55"
                style={{ height: `${Math.round(h * 100)}%` }}
              />
            ))}
          </div>
          <span
            aria-hidden="true"
            className={cn(
              // Hidden on tiny tiles (a session row's 112px thumb) where it would cover the play button.
              'absolute start-2.5 top-2.5 hidden place-items-center rounded-full bg-black/35 text-ivory backdrop-blur-sm @[180px]:grid',
              small ? 'size-6' : 'size-8',
            )}
          >
            <HeadphonesIcon weight="fill" className={small ? 'size-3.5' : 'size-[18px]'} />
          </span>
        </div>
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="absolute inset-0 grid place-items-center bg-[linear-gradient(160deg,var(--hero-2),var(--hero))]"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(rgb(247_243_234/0.08)_1.2px,transparent_1.7px)] bg-[length:18px_18px]"
          />
          <BrandSymbol tone="ivory" className={cn('relative opacity-90', small ? 'size-10' : 'size-14')} />
        </div>
      )}
      {play && (
        <span
          aria-hidden="true"
          className={cn(
            'absolute inset-0 m-auto grid place-items-center rounded-full bg-[rgb(16_22_36/0.42)] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.28)] backdrop-blur-md',
            small ? 'size-9' : 'size-[60px]',
          )}
        >
          <PlayIcon weight="fill" className={cn('translate-x-px', small ? 'size-4' : 'size-[26px]')} />
        </span>
      )}
    </div>
  )
}

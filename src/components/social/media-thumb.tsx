'use client'

import { useState } from 'react'
import Image from 'next/image'
import { PlayIcon } from '@phosphor-icons/react/dist/ssr'
import { youtubeThumbnail } from '@/core/lessons'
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

/**
 * Recording thumbnail (YouTube hqdefault via next/image) with a branded navy tile as the
 * fallback for non-YouTube links, malformed URLs and images that fail to load.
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
  const [failed, setFailed] = useState(false)
  const showImage = src && !failed
  const small = aspect !== '16/9'

  return (
    <div className={cn('relative w-full overflow-hidden bg-[#f3f4f6]', ASPECT[aspect], className)}>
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

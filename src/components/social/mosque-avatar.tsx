import { cn } from '@/lib/utils'
import { mosqueMonogram } from './monogram'

export { mosqueMonogram }

export interface MosqueAvatarProps {
  name: string
  /** Diameter of the avatar itself in px; a ring adds ~4–9px around it. */
  size?: number
  /** fresh = gold story ring (posted in the last 7 days), seen = grey ring, none = no ring. */
  ring?: 'fresh' | 'seen' | 'none'
  className?: string
}

const ARABIC = /[؀-ۿ]/

/**
 * Monogram avatar on a navy-tinted circle (concept-final `.av` / `.ring`).
 * Works in server and client components. Decorative: put the mosque's name on the link
 * or text next to it.
 */
export function MosqueAvatar({ name, size = 32, ring = 'none', className }: MosqueAvatarProps) {
  const monogram = mosqueMonogram(name)
  const arabic = ARABIC.test(monogram)
  const big = size >= 56

  const avatar = (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 select-none place-items-center rounded-full bg-tint font-semibold leading-none text-ink',
        !arabic && 'tracking-[0.02em]',
        ring === 'none' && className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * (arabic ? 0.4 : 0.34)),
      }}
    >
      {monogram}
    </span>
  )

  if (ring === 'none') return avatar

  // Ring width and white gap scale a little with size (2.5/2px for stories, 1.5px when small).
  const width = ring === 'seen' ? 1.5 : big ? 2.5 : 1.5
  const gap = big ? 2 : 1.5

  return (
    <span
      aria-hidden="true"
      className={cn('inline-grid shrink-0 rounded-full', className)}
      style={{
        width: size + 2 * (width + gap),
        height: size + 2 * (width + gap),
        padding: width,
        background:
          ring === 'fresh'
            ? 'conic-gradient(from 210deg, var(--brand-gold), var(--gold-2), #E9B93A, var(--gold-2), var(--brand-gold))'
            : 'var(--seen)',
      }}
    >
      <span className="grid rounded-full bg-background" style={{ padding: gap }}>
        {avatar}
      </span>
    </span>
  )
}

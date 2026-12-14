import { cn } from '@/lib/utils'

// The Halaqa symbol from design/logo/kit. `full` = 13 dots (≥ 40px), otherwise the 7-dot cut
// that stays legible at small sizes. The top dot is always gold (the sheikh of the circle).
const FULL_DOTS: Array<[number, number]> = [
  [60, 220], [60, 185.92], [60, 151.83], [62.47, 117.93], [75.45, 86.6], [98.17, 61.41],
  [196, 220], [196, 185.92], [196, 151.83], [193.53, 117.93], [180.55, 86.6], [157.83, 61.41],
]
const SMALL_DOTS: Array<[number, number]> = [
  [60, 220], [60, 151.83], [75.45, 86.6], [196, 220], [196, 151.83], [180.55, 86.6],
]

interface BrandSymbolProps {
  className?: string
  variant?: 'full' | 'small'
  tone?: 'navy' | 'ivory'
  title?: string
  /** Fade the circle of dots but keep the gold dot at full strength (decorative use). */
  dotOpacity?: number
}

export function BrandSymbol({
  className,
  variant = 'small',
  tone = 'navy',
  title,
  dotOpacity = 1,
}: BrandSymbolProps) {
  const dots = variant === 'full' ? FULL_DOTS : SMALL_DOTS
  const r = variant === 'full' ? 11.5 : 19
  // navy follows the text colour (`text-ink`), so the logo flips to light in dark mode
  const fill = tone === 'navy' ? 'currentColor' : '#F7F3EA'
  return (
    <svg
      viewBox="0 0 256 256"
      className={cn('shrink-0', tone === 'navy' && 'text-ink', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      {dots.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={fill} fillOpacity={dotOpacity} />
      ))}
      <circle cx={128} cy={45.26} r={r} fill="#D4A017" />
    </svg>
  )
}

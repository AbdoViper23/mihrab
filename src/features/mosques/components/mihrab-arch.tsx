import { cn } from '@/lib/utils'

// The mihrab outline of the logo (13 points), drawn as a fine dotted arch with a gold dot at
// the apex — the frame around the avatar on the mosque profile hero (concept-final `arch()`).
const OUTLINE: Array<[number, number]> = [
  [60, 220],
  [60, 185.92],
  [60, 151.83],
  [62.47, 117.93],
  [75.45, 86.6],
  [98.17, 61.41],
  [128, 45.26],
  [157.83, 61.41],
  [180.55, 86.6],
  [193.53, 117.93],
  [196, 151.83],
  [196, 185.92],
  [196, 220],
]
const APEX: [number, number] = [128, 45.26]
const VIEW_W = 256
const VIEW_H = 232

const DOTS = (() => {
  const step = 34 / 5
  const dots: Array<[number, number]> = []
  for (let i = 0; i < OUTLINE.length - 1; i++) {
    const [x1, y1] = OUTLINE[i]
    const [x2, y2] = OUTLINE[i + 1]
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / step))
    for (let k = 0; k < n; k++) dots.push([x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n])
  }
  dots.push(OUTLINE[OUTLINE.length - 1])
  return dots.filter(([x, y]) => !(x === APEX[0] && Math.abs(y - APEX[1]) < 0.1))
})()

/** Decorative; `width` in px (height follows the 256×232 viewBox). */
export function MihrabArch({ width = 248, className }: { width?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={Number(((width * VIEW_H) / VIEW_W).toFixed(1))}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className={cn('pointer-events-none', className)}
    >
      {DOTS.map(([x, y]) => (
        <circle
          key={`${x.toFixed(2)}-${y.toFixed(2)}`}
          cx={x.toFixed(2)}
          cy={y.toFixed(2)}
          r={2.6}
          fill="#F7F3EA"
          fillOpacity={0.3}
        />
      ))}
      <circle cx={APEX[0]} cy={APEX[1]} r={8} fill="#D4A017" />
    </svg>
  )
}

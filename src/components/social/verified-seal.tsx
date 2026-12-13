import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

// Gold 12-point rosette (24 alternating radii) around a navy check, as in concept-final.
const SEAL_PATH = (() => {
  const points: string[] = []
  for (let i = 0; i < 24; i++) {
    const angle = (Math.PI * 2 * i) / 24 - Math.PI / 2
    const r = i % 2 ? 9.6 : 11.2
    points.push(`${(12 + r * Math.cos(angle)).toFixed(2)},${(12 + r * Math.sin(angle)).toFixed(2)}`)
  }
  return `M${points.join('L')}Z`
})()

/** Verified-mosque seal. 14px by default; size it with className (e.g. `size-4`). */
export function VerifiedSeal({ className }: { className?: string }) {
  const t = useTranslations('common.social')
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-label={t('verified')}
      className={cn('inline-block size-3.5 shrink-0 align-[-2px]', className)}
    >
      <title>{t('verified')}</title>
      <path
        d={SEAL_PATH}
        fill="#D4A017"
        stroke="#D4A017"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <path
        d="M7.6 12.4l2.9 2.9 5.9-6"
        fill="none"
        stroke="#1B2A4A"
        strokeWidth={2.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

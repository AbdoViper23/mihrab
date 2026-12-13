import type { ReactNode } from 'react'

// Shared look for per-page link previews (WhatsApp, Telegram, X).
// Brand: navy #1B2A4A, gold #D4A017, ivory #F7F3EA — see design/logo/kit/GUIDELINES.md.
export const OG_SIZE = { width: 1200, height: 630 }

const NAVY = '#1B2A4A'
const GOLD = '#D4A017'
const IVORY = '#F7F3EA'

// The Halaqa symbol (7-dot cut) drawn as SVG so satori can render it.
function BrandSymbol({ size = 64 }: { size?: number }) {
  const dots: Array<[number, number]> = [
    [60, 220],
    [60, 151.83],
    [75.45, 86.6],
    [196, 220],
    [196, 151.83],
    [180.55, 86.6],
  ]
  return (
    <svg width={size} height={size} viewBox="0 0 256 256">
      {dots.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={19} fill={IVORY} />
      ))}
      <circle cx={128} cy={45.26} r={19} fill={GOLD} />
    </svg>
  )
}

export function OgFrame({
  eyebrow,
  title,
  subtitle,
  footer,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
  footer: string
}): ReactNode {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: NAVY,
        color: IVORY,
        padding: '64px 72px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
          <BrandSymbol size={64} />
          <span style={{ fontSize: '34px', fontWeight: 700, letterSpacing: '-0.5px' }}>Mihrab</span>
        </div>
        {eyebrow && (
          <div
            style={{
              display: 'flex',
              backgroundColor: GOLD,
              color: NAVY,
              padding: '8px 22px',
              borderRadius: '999px',
              fontSize: '24px',
              fontWeight: 700,
              textTransform: 'capitalize',
            }}
          >
            {eyebrow}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div
          style={{
            display: 'flex',
            fontSize: title.length > 40 ? '56px' : '68px',
            fontWeight: 700,
            lineHeight: 1.1,
            letterSpacing: '-1px',
          }}
        >
          {title}
        </div>
        {subtitle && (
          <div style={{ display: 'flex', fontSize: '30px', color: 'rgba(247,243,234,0.75)' }}>
            {subtitle}
          </div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          borderTop: '2px solid rgba(247,243,234,0.18)',
          paddingTop: '24px',
          fontSize: '24px',
          fontWeight: 600,
          color: 'rgba(247,243,234,0.85)',
        }}
      >
        <div style={{ width: '12px', height: '12px', borderRadius: '999px', backgroundColor: GOLD }} />
        <span>{footer}</span>
      </div>
    </div>
  )
}

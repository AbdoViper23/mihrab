import { getTranslations } from 'next-intl/server'
import { Bell, CalendarClock, Users } from 'lucide-react'
import { BrandSymbol } from '@/components/shell/brand-mark'

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('auth.panel')
  const points = [
    { icon: CalendarClock, text: t('points.lessons') },
    { icon: Bell, text: t('points.follow') },
    { icon: Users, text: t('points.circles') },
  ]

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-12 lg:py-6">
      <aside className="on-navy relative hidden overflow-hidden rounded-3xl bg-brand-navy p-10 lg:flex lg:min-h-[34rem] lg:flex-col lg:justify-between">
        <BrandSymbol
          variant="full"
          tone="ivory"
          dotOpacity={0.12}
          className="pointer-events-none absolute -bottom-16 -end-10 size-96"
        />
        <BrandSymbol variant="full" tone="ivory" className="relative size-16" />
        <div className="relative flex max-w-md flex-col gap-8">
          <p className="text-3xl font-semibold leading-snug tracking-tight text-brand-ivory">
            {t('title')}
          </p>
          <ul className="flex flex-col gap-4">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-brand-ivory/80">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-brand-gold">
                  <Icon className="size-4" />
                </span>
                <span className="leading-relaxed">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <div className="w-full">{children}</div>
    </div>
  )
}

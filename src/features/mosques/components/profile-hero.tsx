import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  GlobeSimpleIcon,
  MapPinIcon,
  NavigationArrowIcon,
  PhoneIcon,
  WhatsappLogoIcon,
} from '@phosphor-icons/react/dist/ssr'
import type { MosqueRow } from '@/core/mosques'
import { buildWhatsAppShareUrl } from '@/core/lessons'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { VerifiedSeal } from '@/components/social/verified-seal'
import { FollowMosqueButton } from './follow-mosque-button'
import { MihrabArch } from './mihrab-arch'
import { directionsUrl } from '../profile'

interface ProfileHeroProps {
  mosque: MosqueRow
  locale: string
  stats: { followers: number; lessons: number; recordings: number }
  following: boolean
  isAuthenticated: boolean
  shareUrl: string
}

const roundButton =
  'grid size-11 shrink-0 place-items-center rounded-full bg-hero-3 text-ivory transition-colors hover:bg-[#22345a] active:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold [&_svg]:size-[22px]'

/**
 * Mosque profile hero (concept C, "Night"): dotted mihrab arch around a gold-ringed
 * monogram, name + seal, area, three real counts, Follow / WhatsApp / Directions, bio.
 */
export function ProfileHero({
  mosque,
  locale,
  stats,
  following,
  isAuthenticated,
  shareUrl,
}: ProfileHeroProps) {
  const t = useTranslations('mosques')
  const number = new Intl.NumberFormat(locale)
  const area = [mosque.address, mosque.city].filter(Boolean).join(locale.startsWith('ar') ? '، ' : ', ')
  const whatsappHref =
    mosque.whatsapp_url || buildWhatsAppShareUrl(t('share.mosqueMessage', { name: mosque.name }), shareUrl)
  const whatsappLabel = mosque.whatsapp_url ? t('profile.whatsapp') : t('profile.shareWhatsapp')

  const statItems = [
    { key: 'followers', value: stats.followers, label: t('profile.statFollowers', { count: stats.followers }) },
    { key: 'lessons', value: stats.lessons, label: t('profile.statLessons', { count: stats.lessons }) },
    { key: 'recordings', value: stats.recordings, label: t('profile.statRecordings', { count: stats.recordings }) },
  ]

  return (
    <section
      aria-labelledby="mosque-name"
      className="relative isolate overflow-hidden bg-hero pb-7 text-ivory"
    >
      {/* Navy wash with a fading dot grid behind the arch. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-20 h-[236px] bg-gradient-to-b from-hero-2 to-hero" />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-[236px] bg-[radial-gradient(rgb(247_243_234/0.08)_1.2px,transparent_1.7px)] bg-[length:18px_18px] [mask-image:linear-gradient(#000,transparent)]"
      />
      <MihrabArch width={248} className="absolute inset-x-0 top-1 mx-auto" />

      <div className="relative mx-auto flex max-w-[935px] flex-col items-center px-4 pt-28 text-center">
        <span className="inline-grid shrink-0 rounded-full bg-gold p-1.5">
          <MosqueAvatar
            name={mosque.name}
            size={96}
            className="bg-hero-3 text-ivory shadow-[0_0_0_3px_var(--hero)]"
          />
        </span>

        <h2
          id="mosque-name"
          className="mt-3 flex max-w-full items-center justify-center gap-1.5 text-[20px] font-semibold leading-tight [overflow-wrap:anywhere] rtl:text-[21px] rtl:leading-normal"
        >
          <bdi className="min-w-0">{mosque.name}</bdi>
          {mosque.status === 'verified' && <VerifiedSeal className="size-[18px]" />}
        </h2>

        {area && (
          <p className="mt-0.5 flex max-w-full items-center justify-center gap-1 text-small text-ivory/70">
            <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
            <bdi className="min-w-0">{area}</bdi>
          </p>
        )}

        <dl className="mt-4 flex justify-center">
          {statItems.map((s, i) => (
            <div
              key={s.key}
              className={
                i > 0
                  ? 'flex min-w-24 flex-col-reverse items-center border-s border-ivory/15 px-2'
                  : 'flex min-w-24 flex-col-reverse items-center px-2'
              }
            >
              <dt className="text-meta text-ivory/70">{s.label}</dt>
              <dd className="text-[18px] font-semibold leading-tight tabular-nums">{number.format(s.value)}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-[18px] flex w-full max-w-[320px] gap-2">
          <FollowMosqueButton
            variant="hero"
            mosqueId={mosque.id}
            mosqueSlug={mosque.slug}
            initialFollowing={following}
            isAuthenticated={isAuthenticated}
          />
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={whatsappLabel}
            title={whatsappLabel}
            className={roundButton}
          >
            <WhatsappLogoIcon />
          </a>
          <a
            href={directionsUrl(mosque.lat, mosque.lng)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('profile.directions')}
            title={t('profile.directions')}
            className={roundButton}
          >
            <NavigationArrowIcon />
          </a>
        </div>

        {mosque.description && (
          <p className="mt-3.5 max-w-[330px] whitespace-pre-line text-body text-ivory md:max-w-md">
            <bdi>{mosque.description}</bdi>
          </p>
        )}

        {(mosque.website || mosque.phone) && (
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-small">
            {mosque.website && (
              <a
                href={mosque.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-ivory/70 underline-offset-4 hover:text-ivory hover:underline"
              >
                <GlobeSimpleIcon aria-hidden="true" className="size-4" />
                <span>{t('profile.website')}</span>
              </a>
            )}
            {mosque.phone && (
              <a
                href={`tel:${mosque.phone}`}
                className="inline-flex items-center gap-1 text-ivory/70 underline-offset-4 hover:text-ivory hover:underline"
              >
                <PhoneIcon aria-hidden="true" className="size-4" />
                <span>{t('profile.call')}</span>
              </a>
            )}
          </div>
        )}

        {mosque.status === 'unclaimed' && (
          <div className="mt-5 w-full max-w-[330px] rounded-xl bg-hero-2 p-4 text-center shadow-[inset_0_0_0_1px_rgb(247_243_234/0.14)]">
            <p className="text-name font-semibold">{t('profile.claim.title')}</p>
            <p className="mt-1 text-small text-ivory/70">{t('profile.claim.body')}</p>
            <Link
              href={`/mosques/${mosque.slug}/claim`}
              className="mt-3 inline-flex h-9 items-center justify-center rounded-full bg-gold px-5 text-small font-semibold text-brand-navy transition-colors hover:bg-[#e0ad24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              {t('profile.claim.cta')}
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}

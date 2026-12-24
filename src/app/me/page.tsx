import { Suspense, type ReactNode } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'
import {
  CaretRightIcon,
  ChatCircleIcon,
  GearSixIcon,
  GlobeSimpleIcon,
  MoonIcon,
  MosqueIcon,
  PlusIcon,
  SignOutIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { getStoryMosques, type StoryMosque } from '@/core/feed'
import { getManagedMosques, type ManagedMosqueItem } from '@/core/mosques'
import { getMyCircles, type MyCirclesResult } from '@/core/circles'
import { formatSurahRange } from '@/core/progress'
import { MyOverallHeatmap } from '@/features/circles/components/my-overall-heatmap'
import { logoutAction } from '@/features/auth/actions'
import { cookies } from 'next/headers'
import { LocaleSwitcher } from '@/components/shell/locale-switcher'
import { ThemeSwitch } from '@/components/shell/theme-toggle'
import { THEME_COOKIE, parseTheme } from '@/lib/theme'
import { PageHeader } from '@/components/shell/page-header'
import { MosqueAvatar } from '@/components/social/mosque-avatar'
import { VerifiedSeal } from '@/components/social/verified-seal'
import { EmptyState } from '@/components/social/empty-state'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { EmptyRow } from './empty-row'
import { SavedSection } from './saved-section'
import { MeLoadError } from './load-error'

export async function generateMetadata() {
  const t = await getTranslations('pages.meScreen')
  return { title: t('title') }
}

const rowClass =
  'flex min-h-14 w-full items-center gap-3 px-4 py-2 text-start text-ink transition-colors hover:bg-black/[0.025] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

function Chevron() {
  return <CaretRightIcon aria-hidden="true" className="size-[18px] shrink-0 text-ink-2 rtl:-scale-x-100" />
}

function SectionHeader({ id, title, aside }: { id: string; title: string; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-4 pb-2 pt-5">
      <h2 id={id} className="text-heading font-semibold tracking-[-0.01em] [html[lang=ar]_&]:tracking-normal">
        {title}
      </h2>
      {aside}
    </div>
  )
}

function RowText({ name, meta, badge }: { name: ReactNode; meta?: ReactNode; badge?: ReactNode }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="flex min-w-0 items-center gap-1 text-name font-semibold leading-[1.35]">
        <span className="truncate">{name}</span>
        {badge}
      </span>
      {meta && <span className="block truncate text-meta text-ink-2">{meta}</span>}
    </span>
  )
}

/** A list-row icon in a 44px slot, so icon rows line up with avatar rows. */
function RowIcon({ children, tinted }: { children: ReactNode; tinted?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-11 shrink-0 place-items-center rounded-full text-ink [&_svg]:size-6',
        tinted && 'bg-tint',
      )}
    >
      {children}
    </span>
  )
}

function displayNameOf(user: { email: string; user_metadata: Record<string, unknown> }): string {
  const meta = user.user_metadata as { display_name?: unknown; full_name?: unknown }
  const pick = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
  return pick(meta.display_name) ?? pick(meta.full_name) ?? user.email.split('@')[0] ?? 'Member'
}

const EMPTY_CIRCLES: MyCirclesResult = { teaching: [], children: [], member: [] }

export default async function MePage() {
  const t = await getTranslations('pages.meScreen')

  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto w-full max-w-[630px]">
        <PageHeader title={t('title')} />
        <SavedSection />
        <SettingsSection signedIn={false} />
      </div>
    )
  }

  const user = await getSessionUser()
  if (!user) {
    redirect('/login?next=/me')
  }

  const supabase = await createClient()
  const locale = await getLocale()
  // Each section degrades to empty on its own; a toast says something didn't load.
  const [followedRes, managedRes, circlesRes] = await Promise.allSettled([
    getStoryMosques(supabase, user.id, 50),
    getManagedMosques(supabase, user.id),
    getMyCircles(supabase, user.id),
  ])
  const failed = [followedRes, managedRes, circlesRes].some((r) => r.status === 'rejected')
  const followed: StoryMosque[] = followedRes.status === 'fulfilled' ? followedRes.value : []
  const managed: ManagedMosqueItem[] = managedRes.status === 'fulfilled' ? managedRes.value : []
  const circles: MyCirclesResult = circlesRes.status === 'fulfilled' ? circlesRes.value : EMPTY_CIRCLES

  const name = displayNameOf(user)
  const nf = new Intl.NumberFormat(locale)
  const circleCount = circles.teaching.length + circles.member.length + circles.children.length

  return (
    <div className="mx-auto w-full max-w-[630px]">
      {failed && <MeLoadError message={t('loadError')} />}
      <PageHeader title={t('title')} />

      {/* Profile head */}
      <div className="flex items-center gap-4 px-4 pb-1 pt-2">
        <MosqueAvatar name={name} size={86} />
        <div className="min-w-0">
          <p className="truncate text-heading font-semibold">{name}</p>
          {user.email && <p className="truncate text-small text-ink-2">{user.email}</p>}
          <p className="mt-0.5 text-small text-ink-2">
            {t.rich('followingCount', {
              count: nf.format(followed.length),
              b: (chunks) => <b className="font-semibold text-ink">{chunks}</b>,
            })}
          </p>
        </div>
      </div>

      {/* Personal overall consistency heatmap (signed-in user only). Streams in after its own
          query instead of holding the whole page back; renders nothing for users in no circle,
          so no skeleton (it would flash and vanish for them). */}
      <Suspense fallback={null}>
        <MyOverallHeatmap />
      </Suspense>

      {/* Mosques you follow */}
      <section aria-labelledby="me-following">
        <SectionHeader id="me-following" title={t('mosquesYouFollow')} />
        {followed.length === 0 ? (
          <EmptyState
            icon={MosqueIcon}
            title={t('followEmpty')}
            body={t('followEmptyBody')}
            className="py-8"
            action={
              <Button asChild variant="secondary">
                <Link href="/explore">{t('findMosques')}</Link>
              </Button>
            }
          />
        ) : (
          <ul>
            {followed.map((m) => (
              <li key={m.id}>
                <Link href={`/mosques/${m.slug}`} className={rowClass}>
                  <MosqueAvatar name={m.name} size={40} ring={m.fresh ? 'fresh' : 'seen'} />
                  <RowText
                    name={m.name}
                    meta={m.city}
                    badge={m.status === 'verified' ? <VerifiedSeal /> : null}
                  />
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* My circles */}
      <section aria-labelledby="me-circles">
        <SectionHeader
          id="me-circles"
          title={t('myCircles')}
          aside={
            circleCount > 0 ? (
              <Link href="/circles" className="text-small font-medium text-ink hover:underline">
                {t('seeAll')}
              </Link>
            ) : null
          }
        />
        {circleCount === 0 ? (
          <EmptyRow
            icon={UsersThreeIcon}
            title={t('circlesEmpty')}
            body={t('circlesEmptyBody')}
            href="/circles"
          />
        ) : (
          <ul>
            {circles.children.map((child) => {
              const meta = [
                t('childIn', { role: t('roles.parent'), circle: child.circleName }),
                child.lastProgress ? formatSurahRange(child.lastProgress, locale) : null,
              ]
                .filter(Boolean)
                .join(' · ')
              return (
                <li key={`child-${child.studentId}`}>
                  <Link
                    href={`/circles/${child.circleId}/students/${child.studentId}`}
                    className={rowClass}
                  >
                    <MosqueAvatar name={child.studentName} size={40} ring="seen" />
                    <RowText name={child.studentName} meta={meta} />
                    {child.unreadMessages > 0 && (
                      <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-gold px-2 text-meta font-semibold text-brand-navy">
                        <ChatCircleIcon weight="fill" aria-hidden="true" className="size-3.5" />
                        <span className="sr-only">
                          {t('unreadMessages', { count: child.unreadMessages })}
                        </span>
                        <span aria-hidden="true">{nf.format(child.unreadMessages)}</span>
                      </span>
                    )}
                    <Chevron />
                  </Link>
                </li>
              )
            })}
            {[...circles.teaching, ...circles.member].map((item) => (
              <li key={`circle-${item.circle.id}`}>
                <Link href={`/circles/${item.circle.id}`} className={rowClass}>
                  <MosqueAvatar name={item.circle.name} size={40} ring="seen" />
                  <RowText
                    name={item.circle.name}
                    meta={[t(`roles.${item.role}`), item.mosqueName].filter(Boolean).join(' · ')}
                  />
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SavedSection />

      {/* Manage */}
      <section aria-labelledby="me-manage">
        <SectionHeader
          id="me-manage"
          title={managed.length > 0 ? t('manage') : t('forMosques')}
          aside={
            managed.length > 0 ? (
              <Link href="/manage" className="text-small font-medium text-ink hover:underline">
                {t('seeAll')}
              </Link>
            ) : null
          }
        />
        <ul>
          {managed.map(({ mosque, role }) => (
            <li key={mosque.id}>
              <Link href={`/manage/mosques/${mosque.id}`} className={rowClass}>
                <MosqueAvatar name={mosque.name} size={40} />
                <RowText
                  name={mosque.name}
                  meta={[t(`roles.${role}`), mosque.city]
                    .filter(Boolean)
                    .join(' · ')}
                  badge={mosque.status === 'verified' ? <VerifiedSeal /> : null}
                />
                <GearSixIcon aria-hidden="true" className="size-5 shrink-0 text-ink-2" />
              </Link>
            </li>
          ))}
          <li>
            <Link href="/manage/mosques/new" className={rowClass}>
              <RowIcon tinted>
                <PlusIcon />
              </RowIcon>
              <RowText name={t('addMosque')} meta={t('addMosqueHint')} />
              <Chevron />
            </Link>
          </li>
        </ul>
      </section>

      <SettingsSection signedIn />
    </div>
  )
}

async function SettingsSection({ signedIn }: { signedIn: boolean }) {
  const t = await getTranslations('pages.meScreen')
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value)
  return (
    <section aria-labelledby="me-settings">
      <hr className="mt-3 border-0 border-t border-line" />
      <SectionHeader id="me-settings" title={t('settings')} />
      <ul>
        <li className="flex min-h-14 items-center gap-3 px-4 py-2">
          <RowIcon>
            <GlobeSimpleIcon />
          </RowIcon>
          <span className="flex-1 text-body">{t('language')}</span>
          <span className="text-small text-ink-2">{t('languageName')}</span>
          <LocaleSwitcher />
        </li>
        <li className="flex min-h-14 items-center gap-3 px-4 py-2">
          <RowIcon>
            <MoonIcon />
          </RowIcon>
          <label htmlFor="me-theme" className="flex-1 cursor-pointer text-body">
            {t('darkMode')}
          </label>
          <ThemeSwitch id="me-theme" initial={theme} />
        </li>
        {signedIn && (
          <li>
            <form action={logoutAction}>
              <button type="submit" className={rowClass}>
                <RowIcon>
                  <SignOutIcon className="rtl:-scale-x-100" />
                </RowIcon>
                <span className="flex-1 text-body">{t('signOut')}</span>
              </button>
            </form>
          </li>
        )}
      </ul>
    </section>
  )
}

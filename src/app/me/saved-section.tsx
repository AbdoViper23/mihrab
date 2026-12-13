'use client'

import { useEffect, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  BookmarkSimpleIcon,
  BookOpenIcon,
  CalendarBlankIcon,
  MegaphoneIcon,
  PlayIcon,
} from '@phosphor-icons/react'
import type { Icon } from '@phosphor-icons/react'
import { useSaved, type SavedItem } from '@/features/saved/saved-store'
import { SaveButton } from '@/features/saved/save-button'
import { MediaThumb } from '@/components/social/media-thumb'
import { EmptyRow } from './empty-row'

const KIND_ICON: Record<SavedItem['kind'], Icon> = {
  recording: PlayIcon,
  lesson: BookOpenIcon,
  event: CalendarBlankIcon,
  announcement: MegaphoneIcon,
}

const noop = () => () => {}

/** True after hydration (saved items live in localStorage, which the server can't see). */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  )
}

/** "Saved" on /me (anchor #saved, linked from the home top bar). Device-local, newest first. */
export function SavedSection() {
  const t = useTranslations('pages.meScreen')
  const { items } = useSaved()
  const hydrated = useHydrated()

  // The browser jumps to #saved before the list renders from localStorage; settle it after.
  useEffect(() => {
    if (hydrated && window.location.hash === '#saved') {
      document.getElementById('saved')?.scrollIntoView({ block: 'start' })
    }
  }, [hydrated])

  return (
    <section id="saved" aria-labelledby="saved-title" className="scroll-mt-14">
      <div className="flex items-baseline justify-between gap-3 px-4 pb-2 pt-5">
        <h2 id="saved-title" className="text-heading font-semibold">
          {t('saved')}
        </h2>
        <span className="text-small text-ink-2">{t('savedHint')}</span>
      </div>

      {!hydrated ? (
        <div className="min-h-[72px]" aria-hidden="true" />
      ) : items.length === 0 ? (
        <EmptyRow
          icon={BookmarkSimpleIcon}
          title={t('savedEmpty')}
          body={t('savedEmptyBody')}
          href="/"
        />
      ) : (
        <ul>
          {items.map((item) => {
            const KindIcon = KIND_ICON[item.kind] ?? BookmarkSimpleIcon
            const kindLabel = t(`kinds.${item.kind}`)
            return (
              <li key={item.key} className="flex items-center gap-1 pe-2">
                <Link
                  href={item.href}
                  className="flex min-w-0 flex-1 items-center gap-3 py-2 ps-4 hover:opacity-80 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  {item.kind === 'recording' ? (
                    <MediaThumb
                      url={item.thumb ?? null}
                      alt=""
                      aspect="1/1"
                      sizes="56px"
                      className="w-14 shrink-0 rounded-[8px] shadow-[inset_0_0_0_1px_var(--line)]"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="grid size-14 shrink-0 place-items-center rounded-[8px] bg-tint text-ink"
                    >
                      <KindIcon className="size-6" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-name font-semibold leading-[1.35] [html[lang=ar]_&]:leading-[1.55]">
                      {item.title}
                    </span>
                    <span className="mt-0.5 block truncate text-meta text-ink-2">
                      {item.mosqueName ? `${item.mosqueName} · ${kindLabel}` : kindLabel}
                    </span>
                  </span>
                </Link>
                <SaveButton item={item} />
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

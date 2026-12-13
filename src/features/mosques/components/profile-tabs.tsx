'use client'

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { PROFILE_TABS, type ProfileTab } from '../profile'


const TabContext = createContext<(tab: ProfileTab) => void>(() => {})

interface ProfileTabsProps {
  initialTab: ProfileTab
  labels: Record<ProfileTab, string>
  ariaLabel: string
  panels: Record<ProfileTab, ReactNode>
}

/**
 * Sticky white underline tabs under the dark hero (concept D `.seg.ptabs`). All four panels
 * are rendered on the server, so switching is instant; the URL keeps `?tab=` for sharing.
 */
export function ProfileTabs({ initialTab, labels, ariaLabel, panels }: ProfileTabsProps) {
  const [tab, setTab] = useState<ProfileTab>(initialTab)
  const barRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Partial<Record<ProfileTab, HTMLButtonElement | null>>>({})

  const select = useCallback((next: ProfileTab, focus = false) => {
    setTab(next)
    if (focus) tabRefs.current[next]?.focus()
    try {
      const url = new URL(window.location.href)
      if (next === 'posts') url.searchParams.delete('tab')
      else url.searchParams.set('tab', next)
      window.history.replaceState(window.history.state, '', url)
    } catch {
      // URL sync is a nicety.
    }
    // If the bar is stuck under the header, bring the top of the new panel into view.
    const bar = barRef.current
    if (bar) {
      const stuckAt = bar.getBoundingClientRect().top + window.scrollY - 56
      if (window.scrollY > stuckAt) window.scrollTo({ top: stuckAt })
    }
  }, [])

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const rtl = document.documentElement.dir === 'rtl'
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight'
    const back = rtl ? 'ArrowRight' : 'ArrowLeft'
    let next = -1
    if (event.key === forward) next = (index + 1) % PROFILE_TABS.length
    else if (event.key === back) next = (index - 1 + PROFILE_TABS.length) % PROFILE_TABS.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = PROFILE_TABS.length - 1
    if (next < 0) return
    event.preventDefault()
    select(PROFILE_TABS[next], true)
  }

  return (
    <TabContext.Provider value={select}>
      <div
        ref={barRef}
        className="sticky top-14 z-20 bg-background shadow-[0_1px_0_var(--line)]"
      >
        <div role="tablist" aria-label={ariaLabel} className="mx-auto flex max-w-[935px]">
          {PROFILE_TABS.map((key, index) => {
            const selected = key === tab
            return (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[key] = el
                }}
                type="button"
                role="tab"
                id={`ptab-${key}`}
                aria-selected={selected}
                aria-controls={`ppanel-${key}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => select(key)}
                onKeyDown={(e) => onKeyDown(e, index)}
                className={cn(
                  'relative h-11 min-w-0 flex-1 truncate px-1 text-name transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink',
                  'after:absolute after:inset-x-0 after:-bottom-px after:h-px after:bg-ink after:transition-transform after:duration-200',
                  selected
                    ? 'font-semibold text-ink after:scale-x-100'
                    : 'font-medium text-ink-2 after:scale-x-0 hover:text-ink',
                )}
              >
                {labels[key]}
              </button>
            )
          })}
        </div>
      </div>
      {PROFILE_TABS.map((key) => (
        <div
          key={key}
          role="tabpanel"
          id={`ppanel-${key}`}
          aria-labelledby={`ptab-${key}`}
          hidden={key !== tab}
          className="mx-auto w-full max-w-[935px]"
        >
          {panels[key]}
        </div>
      ))}
    </TabContext.Provider>
  )
}

/** A text button inside a panel that switches tabs (e.g. "See all" → Lessons). */
export function ProfileTabLink({
  tab,
  children,
  className,
}: {
  tab: ProfileTab
  children: ReactNode
  className?: string
}) {
  const select = useContext(TabContext)
  return (
    <button
      type="button"
      onClick={() => select(tab)}
      className={cn(
        'text-small font-medium text-ink underline-offset-4 hover:underline',
        className,
      )}
    >
      {children}
    </button>
  )
}

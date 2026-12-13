'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { MagnifyingGlassIcon, SlidersHorizontalIcon, XIcon } from '@phosphor-icons/react'
import { LESSON_TOPICS } from '@/core/schemas/lessons'
import type { LibraryMosqueOption } from '@/core/library'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

interface LibraryFiltersProps {
  mosques: LibraryMosqueOption[]
  initialQ: string
  initialTopic: string
  initialMosqueId: string
  initialTeacher: string
}

const ALL_VALUE = '__all__'

interface FilterState {
  q: string
  topic: string
  mosqueId: string
  teacher: string
}

function toHref(f: FilterState): string {
  const params = new URLSearchParams()
  if (f.q.trim()) params.set('q', f.q.trim())
  if (f.topic && f.topic !== ALL_VALUE) params.set('topic', f.topic)
  if (f.mosqueId && f.mosqueId !== ALL_VALUE) params.set('mosqueId', f.mosqueId)
  if (f.teacher.trim()) params.set('teacher', f.teacher.trim())
  const qs = params.toString()
  return qs ? `/library?${qs}` : '/library'
}

/** Search pill, topic chips, and (behind the sliders button) mosque + teacher filters. */
export function LibraryFilters({
  mosques,
  initialQ,
  initialTopic,
  initialMosqueId,
  initialTeacher,
}: LibraryFiltersProps) {
  const router = useRouter()
  const t = useTranslations('library')
  const tLessons = useTranslations('lessons')
  const [isPending, startTransition] = useTransition()

  const [q, setQ] = useState(initialQ)
  const [topic, setTopic] = useState(initialTopic || ALL_VALUE)
  const [mosqueId, setMosqueId] = useState(initialMosqueId || ALL_VALUE)
  const [teacher, setTeacher] = useState(initialTeacher)
  const [moreOpen, setMoreOpen] = useState(Boolean(initialMosqueId || initialTeacher))

  const state: FilterState = { q, topic, mosqueId, teacher }

  function go(next: FilterState) {
    startTransition(() => router.push(toHref(next)))
  }

  function applyFilters(e: React.FormEvent) {
    e.preventDefault()
    go(state)
  }

  function pickTopic(value: string) {
    setTopic(value)
    go({ ...state, topic: value })
  }

  function clearFilters() {
    const cleared = { q: '', topic: ALL_VALUE, mosqueId: ALL_VALUE, teacher: '' }
    setQ(cleared.q)
    setTopic(cleared.topic)
    setMosqueId(cleared.mosqueId)
    setTeacher(cleared.teacher)
    go(cleared)
  }

  const hasFilters =
    Boolean(q.trim()) || topic !== ALL_VALUE || mosqueId !== ALL_VALUE || Boolean(teacher.trim())
  const moreActive = mosqueId !== ALL_VALUE || Boolean(teacher.trim())

  const chip = (active: boolean) =>
    cn(
      'inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-small font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
      active ? 'bg-ink text-white' : 'bg-fill text-ink hover:bg-[#e3e3e3]',
    )

  return (
    <form onSubmit={applyFilters} aria-busy={isPending} className="flex flex-col gap-3">
      <div className="flex items-center gap-2 px-4">
        <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-fill px-3 focus-within:shadow-[0_0_0_2px_var(--ink)]">
          <MagnifyingGlassIcon aria-hidden="true" className="size-5 shrink-0 text-ink-2" />
          <span className="sr-only">{t('searchLabel')}</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('searchPlaceholder')}
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-2"
          />
        </label>
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-controls="library-more-filters"
          aria-label={t('moreFilters')}
          onClick={() => setMoreOpen((v) => !v)}
          className={cn(
            'relative grid size-10 shrink-0 place-items-center rounded-[10px] transition-colors',
            moreOpen ? 'bg-ink text-white' : 'bg-fill text-ink hover:bg-[#e3e3e3]',
          )}
        >
          <SlidersHorizontalIcon className="size-5" />
          {moreActive && !moreOpen && (
            <span aria-hidden="true" className="absolute end-1.5 top-1.5 size-2 rounded-full bg-gold" />
          )}
        </button>
      </div>

      {moreOpen && (
        <div id="library-more-filters" className="grid gap-2 px-4 sm:grid-cols-[1fr_1fr_auto]">
          <Select value={mosqueId} onValueChange={setMosqueId}>
            <SelectTrigger aria-label={t('filters.mosque')}>
              <SelectValue placeholder={t('filters.allMosques')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>{t('filters.allMosques')}</SelectItem>
              {mosques.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.city ? `${m.name} (${m.city})` : m.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            value={teacher}
            onChange={(e) => setTeacher(e.target.value)}
            placeholder={t('filters.teacherPlaceholder')}
            aria-label={t('filters.teacher')}
          />
          <div className="flex gap-2">
            <Button type="submit" className="h-11 flex-1 md:h-10 sm:flex-none">
              {t('filters.apply')}
            </Button>
            {hasFilters && (
              <Button type="button" variant="secondary" className="h-11 md:h-10" onClick={clearFilters}>
                <XIcon className="size-4" />
                <span>{t('filters.clear')}</span>
              </Button>
            )}
          </div>
        </div>
      )}

      <div
        role="group"
        aria-label={t('topicsLabel')}
        className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1"
      >
        <button type="button" aria-pressed={topic === ALL_VALUE} onClick={() => pickTopic(ALL_VALUE)} className={chip(topic === ALL_VALUE)}>
          {t('filters.allTopics')}
        </button>
        {LESSON_TOPICS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={topic === item}
            onClick={() => pickTopic(item)}
            className={chip(topic === item)}
          >
            {tLessons(`topics.${item}`)}
          </button>
        ))}
      </div>
    </form>
  )
}

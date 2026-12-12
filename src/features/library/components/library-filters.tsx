'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Search, X } from 'lucide-react'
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

interface LibraryFiltersProps {
  mosques: LibraryMosqueOption[]
  initialQ: string
  initialTopic: string
  initialMosqueId: string
  initialTeacher: string
}

const ALL_VALUE = '__all__'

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

  const [q, setQ] = useState(initialQ)
  const [topic, setTopic] = useState(initialTopic || ALL_VALUE)
  const [mosqueId, setMosqueId] = useState(initialMosqueId || ALL_VALUE)
  const [teacher, setTeacher] = useState(initialTeacher)

  function applyFilters(e: React.FormEvent) {
    e.preventDefault()
    const params = new URLSearchParams()
    if (q.trim()) params.set('q', q.trim())
    if (topic && topic !== ALL_VALUE) params.set('topic', topic)
    if (mosqueId && mosqueId !== ALL_VALUE) params.set('mosqueId', mosqueId)
    if (teacher.trim()) params.set('teacher', teacher.trim())
    const qs = params.toString()
    router.push(qs ? `/library?${qs}` : '/library')
  }

  function clearFilters() {
    setQ('')
    setTopic(ALL_VALUE)
    setMosqueId(ALL_VALUE)
    setTeacher('')
    router.push('/library')
  }

  const hasFilters =
    Boolean(q.trim()) ||
    topic !== ALL_VALUE ||
    mosqueId !== ALL_VALUE ||
    Boolean(teacher.trim())

  return (
    <form
      onSubmit={applyFilters}
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="ps-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button type="submit" className="flex-1 sm:flex-none">
            {t('filters.apply')}
          </Button>
          {hasFilters && (
            <Button type="button" variant="outline" onClick={clearFilters}>
              <X className="size-4" />
              <span>{t('filters.clear')}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Select value={topic} onValueChange={setTopic}>
          <SelectTrigger>
            <SelectValue placeholder={t('filters.allTopics')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>{t('filters.allTopics')}</SelectItem>
            {LESSON_TOPICS.map((item) => (
              <SelectItem key={item} value={item}>
                {tLessons(`topics.${item}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={mosqueId} onValueChange={setMosqueId}>
          <SelectTrigger>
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
        />
      </div>
    </form>
  )
}

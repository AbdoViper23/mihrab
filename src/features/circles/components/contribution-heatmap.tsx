'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  getBinaryHeatmapLevel,
  getHeatmapRange,
  getMultiHeatmapLevel,
} from '@/core/heatmap'
import { cn } from '@/lib/utils'

export interface ContributionHeatmapProps {
  counts: Record<string, number>
  mode: 'binary' | 'levels'
  today: string
  weeks?: number
  title?: string
  subtitle?: string
  unitLabel?: string
}

const BINARY_CELL_CLASS: Record<0 | 1, string> = {
  0: 'bg-white dark:bg-zinc-900 border border-border',
  1: 'bg-emerald-600 border border-emerald-700/20',
}

const LEVELS_CELL_CLASS: Record<0 | 1 | 2 | 3, string> = {
  0: 'bg-white dark:bg-zinc-900 border border-border',
  1: 'bg-emerald-200 border border-emerald-300/40',
  2: 'bg-emerald-500 border border-emerald-600/30',
  3: 'bg-emerald-800 border border-emerald-900/40',
}

export function ContributionHeatmap({
  counts,
  mode,
  today,
  weeks = 52,
  title,
  subtitle,
  unitLabel,
}: ContributionHeatmapProps) {
  const locale = useLocale()
  const t = useTranslations('circles.detail.heatmap')
  const scrollRef = useRef<HTMLDivElement>(null)

  const { columns, monthHeaders, dayLabels } = useMemo(() => {
    const range = getHeatmapRange(today, weeks)
    const cols: Array<Array<string | null>> = []

    for (let i = 0; i < range.dates.length; i += 7) {
      const slice: Array<string | null> = range.dates.slice(i, i + 7)
      while (slice.length < 7) slice.push(null)
      cols.push(slice)
    }

    const monthFmt = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' })
    const headers: Array<{ colIndex: number; label: string }> = []
    let lastMonth = -1

    cols.forEach((col, colIndex) => {
      const firstDate = col.find((d): d is string => d !== null)
      if (!firstDate) return
      const dt = new Date(`${firstDate}T00:00:00Z`)
      const m = dt.getUTCMonth()
      if (m !== lastMonth) {
        headers.push({ colIndex, label: monthFmt.format(dt) })
        lastMonth = m
      }
    })

    // Compact day-of-week labels for Sun(0), Mon(1), Wed(3), Fri(5)
    const dayFmt = new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' })
    // 2026-01-04 is a Sunday
    const labels = Array.from({ length: 7 }, (_, idx) =>
      dayFmt.format(new Date(Date.UTC(2026, 0, 4 + idx))),
    )

    return { columns: cols, monthHeaders: headers, dayLabels: labels }
  }, [today, weeks, locale])

  const dateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      }),
    [locale],
  )

  const formatTooltip = (iso: string, count: number) => {
    const label = dateFmt.format(new Date(`${iso}T00:00:00Z`))
    if (mode === 'binary') {
      return count > 0
        ? `${label} — ${t('tooltipDone')}`
        : `${label} — ${t('tooltipNotDone')}`
    }
    if (unitLabel) {
      return `${label} — ${count} ${unitLabel}`
    }
    return `${label} — ${t('tooltipCount', { count })}`
  }

  // Like GitHub, open on the most recent weeks (the grid is wider than most screens).
  // In RTL the newest column sits at the left end, which Chrome reports as a negative scrollLeft.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const rtl = getComputedStyle(el).direction === 'rtl'
    el.scrollLeft = rtl ? -el.scrollWidth : el.scrollWidth
  }, [columns.length])

  return (
    <div className="flex flex-col gap-2.5">
      {(title || subtitle) && (
        <div className="text-start">
          {title && <h4 className="text-name font-semibold text-ink">{title}</h4>}
          {subtitle && <p className="text-meta text-ink-2">{subtitle}</p>}
        </div>
      )}

      <div ref={scrollRef} className="overflow-x-auto pb-1 [scrollbar-width:thin]">
        <div className="inline-flex flex-col gap-1">
          {/* Month headers row */}
          <div className="flex items-end ps-6 text-[10px] leading-none text-ink-2">
            {columns.map((_, colIdx) => {
              const header = monthHeaders.find((h) => h.colIndex === colIdx)
              return (
                <span
                  key={colIdx}
                  className="me-[3px] w-[11px] shrink-0 overflow-visible whitespace-nowrap text-start"
                >
                  {header ? header.label : ''}
                </span>
              )
            })}
          </div>

          {/* Grid body: day labels + 52 week columns */}
          <div className="flex items-start gap-1.5">
            <div
              className="grid w-4 shrink-0 grid-rows-7 gap-[3px] text-[10px] leading-[11px] text-ink-2"
              aria-hidden="true"
            >
              {dayLabels.map((lbl, rowIdx) => (
                <span key={rowIdx} className="h-[11px] text-end">
                  {rowIdx === 1 || rowIdx === 3 || rowIdx === 5 ? lbl : ''}
                </span>
              ))}
            </div>

            <div className="flex gap-[3px]" role="grid" aria-label={title ?? t('gridLabel')}>
              {columns.map((col, colIdx) => (
                <div key={colIdx} className="grid grid-rows-7 gap-[3px]" role="row">
                  {col.map((iso, rowIdx) => {
                    if (!iso) {
                      return <span key={rowIdx} className="size-[11px]" aria-hidden="true" />
                    }
                    const count = counts[iso] ?? 0
                    const cellClass =
                      mode === 'binary'
                        ? BINARY_CELL_CLASS[getBinaryHeatmapLevel(count)]
                        : LEVELS_CELL_CLASS[getMultiHeatmapLevel(count)]
                    const tip = formatTooltip(iso, count)

                    return (
                      <span
                        key={iso}
                        role="gridcell"
                        tabIndex={0}
                        title={tip}
                        aria-label={tip}
                        className={cn(
                          'size-[11px] rounded-[2px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
                          cellClass,
                          iso === today && 'ring-1 ring-ink/40 ring-offset-1',
                        )}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Compact legend */}
      <div className="flex items-center justify-end gap-1.5 text-[11px] text-ink-2">
        {mode === 'binary' ? (
          <>
            <span>{t('legendMissed')}</span>
            <span className={cn('size-[11px] rounded-[2px]', BINARY_CELL_CLASS[0])} aria-hidden="true" />
            <span className={cn('size-[11px] rounded-[2px]', BINARY_CELL_CLASS[1])} aria-hidden="true" />
            <span>{t('legendDone')}</span>
          </>
        ) : (
          <>
            <span>{t('legendLess')}</span>
            <span className={cn('size-[11px] rounded-[2px]', LEVELS_CELL_CLASS[0])} aria-hidden="true" />
            <span className={cn('size-[11px] rounded-[2px]', LEVELS_CELL_CLASS[1])} aria-hidden="true" />
            <span className={cn('size-[11px] rounded-[2px]', LEVELS_CELL_CLASS[2])} aria-hidden="true" />
            <span className={cn('size-[11px] rounded-[2px]', LEVELS_CELL_CLASS[3])} aria-hidden="true" />
            <span>{t('legendMore')}</span>
          </>
        )}
      </div>
    </div>
  )
}

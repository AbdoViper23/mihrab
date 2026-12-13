'use client'

import { useMemo } from 'react'
import { listTimeZones } from '@/core/schedule'

/** Suggestions for a timezone <Input list={id}>. Typing stays possible; validation rejects unknown zones. */
export function TimezoneDatalist({ id }: { id: string }) {
  const zones = useMemo(() => listTimeZones(), [])
  return (
    <datalist id={id}>
      {zones.map((zone) => (
        <option key={zone} value={zone} />
      ))}
    </datalist>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { listTimeZones } from '@/core/schedule'

/**
 * Suggestions for a timezone <Input list={id}>. Typing stays possible; validation rejects unknown zones.
 * Filled after mount: the server's and the browser's zone lists can differ, which would break hydration.
 */
export function TimezoneDatalist({ id }: { id: string }) {
  const [zones, setZones] = useState<string[]>([])
  useEffect(() => {
    setZones(listTimeZones())
  }, [])
  return (
    <datalist id={id}>
      {zones.map((zone) => (
        <option key={zone} value={zone} />
      ))}
    </datalist>
  )
}

'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'

/** Error toast when part of /me failed to load (the sections show their empty state). */
export function MeLoadError({ message }: { message: string }) {
  useEffect(() => {
    toast.error(message)
  }, [message])
  return null
}

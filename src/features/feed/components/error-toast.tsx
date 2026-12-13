'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'

/** Shows an error toast once when a server section failed to load (pages render inline errors too). */
export function ErrorToast({ message }: { message: string }) {
  useEffect(() => {
    toast.error(message, { id: message })
  }, [message])
  return null
}

import { messagePreview } from '@/core/chat'
import { cn } from '@/lib/utils'

/**
 * "Sender: message" on one line. The message keeps its own direction (dir=auto), so an
 * English message in the Arabic UI (or the reverse) is cut at its end, not its beginning.
 */
export function MessagePreview({
  sender,
  body,
  max = 90,
  className,
}: {
  sender: string
  body: string
  max?: number
  className?: string
}) {
  return (
    <span className={cn('flex min-w-0 items-baseline gap-1', className)}>
      <span dir="auto" className="max-w-[45%] shrink-0 truncate">
        {sender}
      </span>
      <span className="-ms-1 shrink-0">:</span>
      <span dir="auto" className="min-w-0 truncate">
        {messagePreview(body, max)}
      </span>
    </span>
  )
}

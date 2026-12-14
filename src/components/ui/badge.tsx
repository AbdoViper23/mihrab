import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex h-6 items-center justify-center rounded-full border px-2.5 text-meta font-medium w-fit whitespace-nowrap shrink-0 gap-1 transition-colors [&_svg]:size-3.5',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-fill text-ink',
        solid: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-muted text-ink-2',
        // Gold fill with navy text (gold is never used as text on white).
        accent: 'border-transparent bg-gold text-brand-navy',
        destructive: 'border-transparent bg-destructive text-destructive-foreground',
        outline: 'border-line text-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }

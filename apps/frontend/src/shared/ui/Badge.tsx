import type { ReactNode } from 'react'
import { cn } from '#/shared/lib/cn'

const TONES = {
  neutral: 'bg-line text-muted',
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-info-soft text-info',
} as const

export type BadgeTone = keyof typeof TONES

interface BadgeProps {
  tone?: BadgeTone
  children: ReactNode
  className?: string
}

/** A short status label, such as a payment status or the units left. */
export function Badge({ tone = 'neutral', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

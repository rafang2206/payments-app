import { cn } from '#/shared/lib/cn'

const SIZES = { sm: 'size-4', md: 'size-6', lg: 'size-10' } as const

interface SpinnerProps {
  size?: keyof typeof SIZES
  /** Announced to screen readers. Omit when the spinner is decorative. */
  label?: string
  className?: string
}

/**
 * A loading indicator. With a `label` it is a polite live region, so screen
 * readers announce the wait; without one it is hidden from them (for example
 * inside a button that already says what is happening).
 */
export function Spinner({ size = 'md', label, className }: SpinnerProps) {
  const circle = (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('motion-safe:animate-spin', SIZES[size], className)}
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
        className="opacity-25"
      />
      <path
        d="M22 12a10 10 0 0 0-10-10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )

  if (!label) {
    return circle
  }
  return (
    <span role="status" className="inline-flex items-center gap-2">
      {circle}
      <span className="sr-only">{label}</span>
    </span>
  )
}

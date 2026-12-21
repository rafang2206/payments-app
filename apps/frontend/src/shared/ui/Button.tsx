import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '#/shared/lib/cn'
import { Spinner } from './Spinner'

const VARIANTS = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-hover disabled:bg-line-strong disabled:text-muted',
  secondary:
    'border border-line-strong bg-surface text-ink hover:bg-canvas disabled:text-subtle',
  ghost: 'text-primary hover:bg-primary-soft disabled:text-subtle',
} as const

const SIZES = {
  // 44 and 48 px: comfortable touch targets.
  md: 'min-h-11 px-4 text-sm',
  lg: 'min-h-12 px-6 text-base',
} as const

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS
  size?: keyof typeof SIZES
  fullWidth?: boolean
  /** Shows a spinner and blocks the button while an action runs. */
  loading?: boolean
  /** Text shown while loading, such as "Procesando pago…". */
  loadingText?: string
  /** To focus the button, e.g. as a modal's `initialFocus`. */
  ref?: Ref<HTMLButtonElement>
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  loadingText,
  disabled,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-control font-semibold transition-colors disabled:cursor-not-allowed',
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading && <Spinner size="sm" />}
      {loading && loadingText ? loadingText : children}
    </button>
  )
}

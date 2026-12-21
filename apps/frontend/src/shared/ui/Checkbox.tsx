import type { InputHTMLAttributes, ReactNode } from 'react'
import { cn } from '#/shared/lib/cn'

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'children'
> {
  /** The label; it may contain links. */
  children: ReactNode
}

/** A checkbox with its label, with a touch target of 44 px or more. */
export function Checkbox({ children, className, ...props }: CheckboxProps) {
  return (
    <label
      className={cn(
        'flex min-h-11 cursor-pointer items-start gap-3 py-1.5 text-sm text-ink',
        className,
      )}
    >
      <input
        type="checkbox"
        className="mt-0.5 size-5 shrink-0 cursor-pointer rounded accent-primary"
        {...props}
      />
      <span>{children}</span>
    </label>
  )
}

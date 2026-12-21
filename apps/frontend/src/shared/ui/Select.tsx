import { useId } from 'react'
import type { SelectHTMLAttributes } from 'react'
import { cn } from '#/shared/lib/cn'

export interface SelectProps extends Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'id'
> {
  label: string
  options: Array<{ value: string; label: string }>
  hint?: string
}

/** A labelled native select: the phone's own picker on mobile. */
export function Select({
  label,
  options,
  hint,
  className,
  ...props
}: SelectProps) {
  const id = useId()
  const hintId = `${id}-hint`

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          aria-describedby={hint ? hintId : undefined}
          className="min-h-12 w-full appearance-none rounded-control border border-line-strong bg-surface py-0 pr-10 pl-3.5 text-base text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-3 my-auto size-5 text-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}

import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode, Ref } from 'react'
import { cn } from '#/shared/lib/cn'

export interface InputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'id'
> {
  label: string
  /** Shown under the field, and announced, when the value is invalid. */
  error?: string
  /** Help shown under the field while there is no error. */
  hint?: string
  /** Content inside the field's right edge, such as a card brand logo. */
  trailing?: ReactNode
  ref?: Ref<HTMLInputElement>
}

/**
 * A labelled text field. The label, hint and error are linked to the input,
 * so screen readers read them with it.
 */
export function Input({
  label,
  error,
  hint,
  trailing,
  className,
  ...props
}: InputProps) {
  const id = useId()
  const messageId = `${id}-message`
  const message = error ?? hint

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={cn(
            // 16 px text: iOS does not zoom into the field on focus.
            'min-h-12 w-full rounded-control border bg-surface px-3.5 text-base text-ink placeholder:text-subtle transition-colors outline-none',
            'focus:border-primary focus:ring-2 focus:ring-primary/25 disabled:bg-canvas disabled:text-muted',
            error
              ? 'border-danger focus:border-danger focus:ring-danger/25'
              : 'border-line-strong',
            trailing ? 'pr-14' : undefined,
          )}
          {...props}
        />
        {trailing && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
            {trailing}
          </span>
        )}
      </div>
      {message && (
        <p
          id={messageId}
          className={cn('text-sm', error ? 'text-danger' : 'text-muted')}
        >
          {message}
        </p>
      )}
    </div>
  )
}

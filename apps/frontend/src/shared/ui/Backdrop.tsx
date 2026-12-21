import { cn } from '#/shared/lib/cn'

interface BackdropProps {
  onClick?: () => void
  className?: string
}

/** Dims the page behind an overlay; clicking it can dismiss the overlay. */
export function Backdrop({ onClick, className }: BackdropProps) {
  return (
    <div
      aria-hidden="true"
      data-testid="backdrop"
      onClick={onClick}
      className={cn(
        'fixed inset-0 bg-ink/50 motion-safe:animate-fade-in',
        className,
      )}
    />
  )
}

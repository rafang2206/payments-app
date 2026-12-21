import { useEffect, useId, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Backdrop } from './Backdrop'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface ModalProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  /** Actions pinned under the content, such as the submit button. */
  footer?: ReactNode
  /**
   * `false` while something must not be interrupted (a payment in progress):
   * Escape, the backdrop and the close button do nothing.
   */
  dismissible?: boolean
  /** The element focused on open; the dialog itself if omitted. */
  initialFocus?: RefObject<HTMLElement | null>
}

/**
 * An accessible dialog: a bottom sheet on phones and a centered card from
 * `sm` up. While open it traps the focus, closes with Escape, locks the page
 * scroll, and gives the focus back to where it was when it closes.
 */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  dismissible = true,
  initialFocus,
}: ModalProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  // Latest values, read by the listeners without re-running the effect.
  const latest = useRef({ onClose, dismissible })
  latest.current = { onClose, dismissible }

  useEffect(() => {
    if (!open) {
      return
    }
    const panel = panelRef.current!
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    ;(initialFocus?.current ?? panel).focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (latest.current.dismissible) {
          event.preventDefault()
          latest.current.onClose()
        }
        return
      }
      if (event.key !== 'Tab') {
        return
      }
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (items.length === 0) {
        event.preventDefault()
        panel.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      const inside = items.includes(active as HTMLElement)
      if (event.shiftKey && (active === first || !inside)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !inside)) {
        event.preventDefault()
        first.focus()
      }
    }

    // The page behind is inert: screen readers (VoiceOver on Safari among
    // them) and clicks cannot reach it while the dialog is open. The dialog
    // lives in a portal, a sibling of the app root.
    const background = Array.from(document.body.children).filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement &&
        !element.contains(panel) &&
        !element.inert,
    )
    for (const element of background) element.inert = true

    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = overflow
      for (const element of background) element.inert = false
      previous?.focus()
    }
    // Runs on open and close only; initialFocus is read once, on open.
  }, [open])

  if (!open) {
    return null
  }

  const dismiss = () => {
    if (dismissible) {
      onClose()
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <Backdrop onClick={dismiss} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative flex max-h-[92dvh] w-full flex-col rounded-t-card bg-surface shadow-overlay outline-none motion-safe:animate-sheet-in sm:max-w-lg sm:rounded-card"
      >
        <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-ink">
            {title}
          </h2>
          {dismissible && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="-mr-2 inline-flex size-11 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink"
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          {children}
        </div>
        {footer && (
          <footer className="border-t border-line px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  )
}

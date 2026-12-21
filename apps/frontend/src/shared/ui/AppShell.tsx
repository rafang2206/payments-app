import type { ReactNode } from 'react'

/**
 * The page frame: header, a centered content column and a footer that says
 * no real money moves. Mobile-first: one column from 375 px wide, wider
 * padding and column from `sm` up.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <span className="flex items-center gap-2 text-base font-bold text-ink">
            <span
              aria-hidden="true"
              className="inline-flex size-8 items-center justify-center rounded-control bg-primary text-sm text-on-primary"
            >
              T
            </span>
            Tienda
          </span>
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="size-4 text-primary"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            Pago seguro
          </span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        {children}
      </main>
      <footer className="border-t border-line">
        <p className="mx-auto w-full max-w-5xl px-4 py-4 text-center text-xs text-muted sm:px-6">
          Entorno de pruebas (sandbox): no se realizan cargos reales.
        </p>
      </footer>
    </div>
  )
}

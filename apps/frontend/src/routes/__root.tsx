import { Suspense, lazy } from 'react'
import { Outlet, createRootRoute } from '@tanstack/react-router'

import '../styles.css'

// Devtools are only fetched in development: they never reach tests or the
// production bundle.
const Devtools =
  import.meta.env.MODE === 'development'
    ? lazy(() => import('../shared/devtools/Devtools'))
    : null

export const Route = createRootRoute({
  component: RootComponent,
})

function RootComponent() {
  return (
    <>
      <Outlet />
      {Devtools && (
        <Suspense fallback={null}>
          <Devtools />
        </Suspense>
      )}
    </>
  )
}

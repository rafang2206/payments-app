import { render } from '@testing-library/react'
import { Provider } from 'react-redux'
import type { ReactElement } from 'react'
import { makeStore } from '../../src/app/store'
import type { RootState } from '../../src/app/store'

/** Renders `ui` with a real store, preloaded with `state`. */
export function renderWithStore(
  ui: ReactElement,
  state: Partial<RootState> = {},
) {
  const store = makeStore(state)
  return { store, ...render(<Provider store={store}>{ui}</Provider>) }
}

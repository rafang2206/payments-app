import { act, renderHook } from '@testing-library/react'
import { Provider } from 'react-redux'
import type { ReactNode } from 'react'
import {
  checkoutStarted,
  selectCheckoutStep,
} from '../features/checkout/checkoutSlice'
import { useAppDispatch, useAppSelector } from './hooks'
import { makeStore } from './store'

describe('typed hooks', () => {
  it('read from and dispatch to the store', () => {
    const store = makeStore()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    )

    const { result } = renderHook(
      () => ({
        step: useAppSelector(selectCheckoutStep),
        dispatch: useAppDispatch(),
      }),
      { wrapper },
    )
    expect(result.current.step).toBe('product')

    act(() => {
      result.current.dispatch(
        checkoutStarted({ productId: 'prod-1', quantity: 1 }),
      )
    })

    expect(result.current.step).toBe('details')
  })
})

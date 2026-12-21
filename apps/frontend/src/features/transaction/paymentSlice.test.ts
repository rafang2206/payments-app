import { makeStore } from '#/app/store'
import {
  checkoutCancelled,
  checkoutReset,
  checkoutStarted,
  detailsSubmitted,
} from '#/features/checkout/checkoutSlice'
import { aCustomer, aDelivery } from '../../../test/fixtures/state'
import {
  initialPaymentState,
  paymentFailed,
  paymentSettled,
  paymentStalled,
  paymentStarted,
  selectPayment,
} from './paymentSlice'

describe('paymentSlice', () => {
  it('tracks the progress of a payment', () => {
    const store = makeStore()

    store.dispatch(paymentStarted())
    expect(selectPayment(store.getState()).status).toBe('processing')

    store.dispatch(paymentStalled())
    expect(selectPayment(store.getState()).status).toBe('stalled')

    store.dispatch(paymentFailed('No'))
    expect(selectPayment(store.getState())).toEqual({
      status: 'failed',
      error: 'No',
    })

    store.dispatch(paymentStarted())
    expect(selectPayment(store.getState())).toEqual({
      status: 'processing',
      error: null,
    })

    store.dispatch(paymentSettled())
    expect(selectPayment(store.getState())).toEqual(initialPaymentState)
  })

  it.each([
    [
      'new details',
      detailsSubmitted({ customer: aCustomer(), delivery: aDelivery() }),
    ],
    ['a new checkout', checkoutStarted({ productId: 'p', quantity: 1 })],
    ['closing the checkout', checkoutCancelled()],
    ['the end of the flow', checkoutReset()],
  ])('forgets a failure on %s', (_, action) => {
    const store = makeStore()
    store.dispatch(paymentFailed('No'))

    store.dispatch(action)

    expect(selectPayment(store.getState())).toEqual(initialPaymentState)
  })
})

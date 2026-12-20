import { aCustomer, aDelivery } from '../../../test/fixtures/state'
import { makeStore } from '../../app/store'
import {
  checkoutCancelled,
  checkoutReset,
  checkoutStarted,
  detailsEditRequested,
  detailsSubmitted,
  initialCheckoutState,
  resultShown,
  selectCheckout,
  selectCheckoutStep,
} from './checkoutSlice'

const details = { customer: aCustomer(), delivery: aDelivery() }

describe('checkoutSlice', () => {
  it('starts on the product step', () => {
    expect(selectCheckout(makeStore().getState())).toEqual(initialCheckoutState)
  })

  it('walks through the flow: product → details → summary → result', () => {
    const store = makeStore()
    const step = () => selectCheckoutStep(store.getState())

    store.dispatch(checkoutStarted({ productId: 'prod-1', quantity: 2 }))
    expect(step()).toBe('details')
    expect(selectCheckout(store.getState())).toMatchObject({
      productId: 'prod-1',
      quantity: 2,
    })

    store.dispatch(detailsSubmitted(details))
    expect(step()).toBe('summary')
    expect(selectCheckout(store.getState())).toMatchObject(details)

    store.dispatch(resultShown())
    expect(step()).toBe('result')
  })

  it('goes back from the summary to the form keeping the data', () => {
    const store = makeStore()
    store.dispatch(checkoutStarted({ productId: 'prod-1', quantity: 1 }))
    store.dispatch(detailsSubmitted(details))

    store.dispatch(detailsEditRequested())

    expect(selectCheckout(store.getState())).toMatchObject({
      step: 'details',
      ...details,
    })
  })

  it('keeps the data when the form is closed and reopened for the same product', () => {
    const store = makeStore()
    store.dispatch(checkoutStarted({ productId: 'prod-1', quantity: 1 }))
    store.dispatch(detailsSubmitted(details))

    store.dispatch(checkoutCancelled())
    expect(selectCheckoutStep(store.getState())).toBe('product')

    store.dispatch(checkoutStarted({ productId: 'prod-1', quantity: 1 }))
    expect(selectCheckout(store.getState())).toMatchObject(details)
  })

  it('clears the form data when another product is chosen', () => {
    const store = makeStore()
    store.dispatch(checkoutStarted({ productId: 'prod-1', quantity: 1 }))
    store.dispatch(detailsSubmitted(details))

    store.dispatch(checkoutStarted({ productId: 'prod-2', quantity: 1 }))

    expect(selectCheckout(store.getState())).toMatchObject({
      productId: 'prod-2',
      customer: null,
      delivery: null,
    })
  })

  it('resets everything when the flow ends', () => {
    const store = makeStore()
    store.dispatch(checkoutStarted({ productId: 'prod-1', quantity: 3 }))
    store.dispatch(detailsSubmitted(details))
    store.dispatch(resultShown())

    store.dispatch(checkoutReset())

    expect(selectCheckout(store.getState())).toEqual(initialCheckoutState)
  })
})

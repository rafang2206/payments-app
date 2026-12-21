import { aTransaction } from '../../../test/fixtures/state'
import { makeStore } from '../../app/store'
import { checkoutReset } from '../checkout/checkoutSlice'
import {
  paymentSent,
  selectIsPaymentInFlight,
  selectIsTransactionPending,
  selectTransaction,
  transactionCreated,
  transactionDiscarded,
  transactionStatusChanged,
} from './transactionSlice'

describe('transactionSlice', () => {
  it('starts without a transaction', () => {
    const state = makeStore().getState()

    expect(selectTransaction(state)).toBeNull()
    expect(selectIsTransactionPending(state)).toBe(false)
  })

  it('stores the created transaction', () => {
    const store = makeStore()

    store.dispatch(transactionCreated(aTransaction()))

    expect(selectTransaction(store.getState())).toEqual(aTransaction())
    expect(selectIsTransactionPending(store.getState())).toBe(true)
  })

  it('updates the status of the current transaction', () => {
    const store = makeStore()
    store.dispatch(transactionCreated(aTransaction()))

    store.dispatch(
      transactionStatusChanged({
        id: 'txn-1',
        status: 'APPROVED',
        statusMessage: null,
      }),
    )

    expect(selectTransaction(store.getState())?.status).toBe('APPROVED')
    expect(selectIsTransactionPending(store.getState())).toBe(false)
  })

  it('ignores status updates for another transaction', () => {
    const store = makeStore()
    store.dispatch(transactionCreated(aTransaction()))

    store.dispatch(
      transactionStatusChanged({
        id: 'other',
        status: 'APPROVED',
        statusMessage: null,
      }),
    )

    expect(selectTransaction(store.getState())?.status).toBe('PENDING')
  })

  it('ignores status updates when there is no transaction', () => {
    const store = makeStore()

    store.dispatch(
      transactionStatusChanged({
        id: 'txn-1',
        status: 'APPROVED',
        statusMessage: null,
      }),
    )

    expect(selectTransaction(store.getState())).toBeNull()
  })

  it('clears the transaction when the checkout ends', () => {
    const store = makeStore()
    store.dispatch(transactionCreated(aTransaction()))

    store.dispatch(checkoutReset())

    expect(selectTransaction(store.getState())).toBeNull()
  })

  it('marks the payment as sent, which makes it in flight while PENDING', () => {
    const store = makeStore()
    store.dispatch(transactionCreated(aTransaction()))
    expect(selectIsPaymentInFlight(store.getState())).toBe(false)

    store.dispatch(paymentSent({ id: 'other' }))
    expect(selectIsPaymentInFlight(store.getState())).toBe(false)

    store.dispatch(paymentSent({ id: 'txn-1' }))
    expect(selectIsPaymentInFlight(store.getState())).toBe(true)

    store.dispatch(
      transactionStatusChanged({
        id: 'txn-1',
        status: 'DECLINED',
        statusMessage: 'Fondos insuficientes',
      }),
    )
    expect(selectTransaction(store.getState())?.statusMessage).toBe(
      'Fondos insuficientes',
    )
    expect(selectIsPaymentInFlight(store.getState())).toBe(false)
  })

  it('discards the transaction', () => {
    const store = makeStore()
    store.dispatch(transactionCreated(aTransaction()))

    store.dispatch(transactionDiscarded())

    expect(selectTransaction(store.getState())).toBeNull()
  })
})

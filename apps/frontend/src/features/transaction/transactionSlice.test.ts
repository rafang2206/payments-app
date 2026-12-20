import { aTransaction } from '../../../test/fixtures/state'
import { makeStore } from '../../app/store'
import { checkoutReset } from '../checkout/checkoutSlice'
import {
  selectIsTransactionPending,
  selectTransaction,
  transactionCreated,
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
      transactionStatusChanged({ id: 'txn-1', status: 'APPROVED' }),
    )

    expect(selectTransaction(store.getState())?.status).toBe('APPROVED')
    expect(selectIsTransactionPending(store.getState())).toBe(false)
  })

  it('ignores status updates for another transaction', () => {
    const store = makeStore()
    store.dispatch(transactionCreated(aTransaction()))

    store.dispatch(
      transactionStatusChanged({ id: 'other', status: 'APPROVED' }),
    )

    expect(selectTransaction(store.getState())?.status).toBe('PENDING')
  })

  it('ignores status updates when there is no transaction', () => {
    const store = makeStore()

    store.dispatch(
      transactionStatusChanged({ id: 'txn-1', status: 'APPROVED' }),
    )

    expect(selectTransaction(store.getState())).toBeNull()
  })

  it('clears the transaction when the checkout ends', () => {
    const store = makeStore()
    store.dispatch(transactionCreated(aTransaction()))

    store.dispatch(checkoutReset())

    expect(selectTransaction(store.getState())).toBeNull()
  })
})

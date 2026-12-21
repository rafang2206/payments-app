import { aCustomer, aDelivery, aTransaction } from '../../test/fixtures/state'
import { cardTokenized } from '../features/card/cardSlice'
import {
  checkoutStarted,
  detailsSubmitted,
} from '../features/checkout/checkoutSlice'
import { productsReceived } from '../features/products/productsSlice'
import { transactionCreated } from '../features/transaction/transactionSlice'
import { STORAGE_KEY } from './persistence'
import { makeStore, persistStore, setupStore } from './store'

const savedRaw = (storage: Storage) =>
  JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null')

describe('store', () => {
  beforeEach(() => window.localStorage.clear())

  it('combines the seven slices', () => {
    expect(Object.keys(makeStore().getState()).sort()).toEqual([
      'card',
      'checkout',
      'payment',
      'paymentTerms',
      'products',
      'quote',
      'transaction',
    ])
  })

  it('saves the checkout progress and the transaction when they change', () => {
    const store = makeStore()
    persistStore(store, window.localStorage)

    store.dispatch(checkoutStarted({ productId: 'prod-1', quantity: 1 }))
    store.dispatch(transactionCreated(aTransaction()))

    expect(savedRaw(window.localStorage).state).toEqual({
      checkout: store.getState().checkout,
      transaction: store.getState().transaction,
    })
  })

  it('does not write when only non-persisted slices change', () => {
    const store = makeStore()
    // jsdom defines the Storage methods on the prototype.
    const setItem = jest.spyOn(Storage.prototype, 'setItem')
    persistStore(store, window.localStorage)

    store.dispatch(productsReceived([]))
    store.dispatch(
      cardTokenized({
        token: 'tok_test_secret',
        brand: 'VISA',
        lastFour: '4242',
        installments: 1,
        acceptanceToken: 'acceptance-fake',
        personalDataAuthToken: 'personal-data-fake',
      }),
    )

    expect(setItem).not.toHaveBeenCalled()
    setItem.mockRestore()
  })

  it('never writes the card to storage', () => {
    const store = makeStore()
    persistStore(store, window.localStorage)

    store.dispatch(
      cardTokenized({
        token: 'tok_test_secret',
        brand: 'VISA',
        lastFour: '4242',
        installments: 1,
        acceptanceToken: 'acceptance-fake',
        personalDataAuthToken: 'personal-data-fake',
      }),
    )
    store.dispatch(checkoutStarted({ productId: 'prod-1', quantity: 1 }))

    const raw = window.localStorage.getItem(STORAGE_KEY)!
    expect(raw).not.toContain('tok_test_secret')
    expect(raw).not.toContain('4242')
  })

  it('stops saving when unsubscribed', () => {
    const store = makeStore()
    const stop = persistStore(store, window.localStorage)

    stop()
    store.dispatch(checkoutStarted({ productId: 'prod-1', quantity: 1 }))

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('restores the flow after a refresh, without the card', () => {
    const before = setupStore(window.localStorage)
    before.dispatch(checkoutStarted({ productId: 'prod-1', quantity: 2 }))
    before.dispatch(
      detailsSubmitted({ customer: aCustomer(), delivery: aDelivery() }),
    )
    before.dispatch(
      cardTokenized({
        token: 'tok_test_secret',
        brand: 'MASTERCARD',
        lastFour: '5555',
        installments: 1,
        acceptanceToken: 'acceptance-fake',
        personalDataAuthToken: 'personal-data-fake',
      }),
    )
    before.dispatch(transactionCreated(aTransaction()))

    const after = setupStore(window.localStorage)

    expect(after.getState().checkout).toEqual(before.getState().checkout)
    expect(after.getState().transaction).toEqual(before.getState().transaction)
    expect(after.getState().card.token).toBeNull()
  })

  it('uses the browser storage by default', () => {
    const store = setupStore()

    store.dispatch(checkoutStarted({ productId: 'prod-1', quantity: 1 }))

    expect(savedRaw(window.localStorage).state.checkout.productId).toBe(
      'prod-1',
    )
  })
})

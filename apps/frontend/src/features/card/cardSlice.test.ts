import { makeStore } from '../../app/store'
import { checkoutReset } from '../checkout/checkoutSlice'
import {
  cardCleared,
  cardTokenSpent,
  cardTokenized,
  initialCardState,
  selectCard,
  selectHasCardToken,
} from './cardSlice'

const tokenized = {
  token: 'tok_test_fake',
  brand: 'VISA' as const,
  lastFour: '4242',
  installments: 3,
  acceptanceToken: 'acceptance-fake',
  personalDataAuthToken: 'personal-data-fake',
}

describe('cardSlice', () => {
  it('starts without a card', () => {
    const state = makeStore().getState()

    expect(selectCard(state)).toEqual(initialCardState)
    expect(selectHasCardToken(state)).toBe(false)
  })

  it('stores only the token and what the summary shows', () => {
    const store = makeStore()

    store.dispatch(cardTokenized(tokenized))

    expect(selectCard(store.getState())).toEqual(tokenized)
    expect(selectHasCardToken(store.getState())).toBe(true)
  })

  it('clears the card on demand', () => {
    const store = makeStore()
    store.dispatch(cardTokenized(tokenized))

    store.dispatch(cardCleared())

    expect(selectCard(store.getState())).toEqual(initialCardState)
  })

  it('clears the card when the checkout ends', () => {
    const store = makeStore()
    store.dispatch(cardTokenized(tokenized))

    store.dispatch(checkoutReset())

    expect(selectCard(store.getState())).toEqual(initialCardState)
  })

  it('drops the token and contracts once spent, keeping what the summary shows', () => {
    const store = makeStore()
    store.dispatch(cardTokenized(tokenized))

    store.dispatch(cardTokenSpent())

    expect(selectCard(store.getState())).toEqual({
      ...tokenized,
      token: null,
      acceptanceToken: null,
      personalDataAuthToken: null,
    })
    expect(selectHasCardToken(store.getState())).toBe(false)
  })
})

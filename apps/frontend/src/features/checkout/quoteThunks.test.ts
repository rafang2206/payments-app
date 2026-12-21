import { makeStore } from '#/app/store'
import { mockFetch } from '../../../test/fixtures/fetch'
import { aQuote } from '../../../test/fixtures/state'
import { checkoutReset } from './checkoutSlice'
import { initialQuoteState } from './quoteSlice'
import {
  QUOTE_ERROR,
  QUOTE_OFFLINE_ERROR,
  QUOTE_OUT_OF_STOCK_ERROR,
  loadQuote,
} from './quoteThunks'

describe('loadQuote', () => {
  it('keeps the quote, and does not ask again for the same purchase', async () => {
    const fetch = mockFetch({ body: aQuote() })
    const store = makeStore()

    await store.dispatch(loadQuote('prod-1', 1))
    await store.dispatch(loadQuote('prod-1', 1))

    expect(store.getState().quote).toEqual({
      status: 'succeeded',
      quote: aQuote(),
      error: null,
    })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('asks again when the quantity changed', async () => {
    const fetch = mockFetch({ body: aQuote({ quantity: 2 }) })
    const store = makeStore({
      quote: { status: 'succeeded', quote: aQuote(), error: null },
    })

    await store.dispatch(loadQuote('prod-1', 2))

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(store.getState().quote.quote?.quantity).toBe(2)
  })

  it('does not start a second load while one runs', async () => {
    const fetch = mockFetch({ body: aQuote() })
    const store = makeStore({
      quote: { ...initialQuoteState, status: 'loading' },
    })

    await store.dispatch(loadQuote('prod-1', 1))

    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    [
      {
        status: 409,
        body: { statusCode: 409, code: 'INSUFFICIENT_STOCK', message: 'x' },
      },
      QUOTE_OUT_OF_STOCK_ERROR,
    ],
    [{ reject: true as const }, QUOTE_OFFLINE_ERROR],
    [
      {
        status: 500,
        body: { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
      },
      QUOTE_ERROR,
    ],
  ])('explains a failure (%j)', async (answer, message) => {
    mockFetch(answer)
    const store = makeStore({
      quote: { status: 'succeeded', quote: aQuote(), error: null },
    })

    await store.dispatch(loadQuote('prod-1', 2))

    expect(store.getState().quote).toEqual({
      status: 'failed',
      quote: null,
      error: message,
    })
  })

  it('forgets the quote when the flow ends', async () => {
    mockFetch({ body: aQuote() })
    const store = makeStore()
    await store.dispatch(loadQuote('prod-1', 1))

    store.dispatch(checkoutReset())

    expect(store.getState().quote).toEqual(initialQuoteState)
  })
})

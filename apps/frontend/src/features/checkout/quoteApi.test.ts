import { ApiError } from '#/shared/lib/http'
import { mockFetch } from '../../../test/fixtures/fetch'
import { aQuote } from '../../../test/fixtures/state'
import { fetchQuote } from './quoteApi'

const codeOf = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected a failure')
    },
    (error: unknown) => {
      expect(error).toBeInstanceOf(ApiError)
      return (error as ApiError).code
    },
  )

describe('fetchQuote', () => {
  it('posts the product and quantity, and keeps only the amounts', async () => {
    const fetch = mockFetch({
      body: { ...aQuote({ quantity: 2 }), currency: 'COP', extra: true },
    })

    await expect(fetchQuote('prod-1', 2)).resolves.toEqual(
      aQuote({ quantity: 2 }),
    )
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:3000/transactions/quote',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ productId: 'prod-1', quantity: 2 }),
      }),
    )
  })

  it.each([
    ['an empty body', null],
    ['a missing amount', { ...aQuote(), amounts: { totalInCents: 1 } }],
    [
      'a negative amount',
      { ...aQuote(), amounts: { ...aQuote().amounts, baseFeeInCents: -1 } },
    ],
    ['a quantity that is not a number', { ...aQuote(), quantity: '1' }],
  ])('rejects %s', async (_, body) => {
    mockFetch({ body })

    await expect(codeOf(fetchQuote('prod-1', 1))).resolves.toBe(
      'INVALID_RESPONSE',
    )
  })

  it('passes the API error through', async () => {
    mockFetch({
      status: 409,
      body: { statusCode: 409, code: 'INSUFFICIENT_STOCK', message: 'x' },
    })

    await expect(codeOf(fetchQuote('prod-1', 1))).resolves.toBe(
      'INSUFFICIENT_STOCK',
    )
  })
})

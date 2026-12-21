import { mockFetch } from '../../../test/fixtures/fetch'
import { aProduct } from '../../../test/fixtures/state'
import { fetchProducts } from './productsApi'

describe('fetchProducts', () => {
  it('returns the catalog with only the fields the UI uses', async () => {
    mockFetch({
      body: [{ ...aProduct(), currency: 'COP', stock: 7, reservedStock: 2 }],
    })

    await expect(fetchProducts()).resolves.toEqual([aProduct()])
  })

  it.each([
    ['not a list', { items: [] }],
    ['a product without a price', [{ ...aProduct(), priceInCents: '100' }]],
    ['a null entry', [null]],
  ])('rejects a response that is %s', async (_, body) => {
    mockFetch({ body })

    await expect(fetchProducts()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    })
  })
})

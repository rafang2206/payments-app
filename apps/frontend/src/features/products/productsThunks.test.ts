import { makeStore } from '#/app/store'
import { mockFetch } from '../../../test/fixtures/fetch'
import { aProduct } from '../../../test/fixtures/state'
import {
  PRODUCTS_LOAD_ERROR,
  PRODUCTS_OFFLINE_ERROR,
  loadProducts,
} from './productsThunks'
import { initialProductsState } from './productsSlice'

describe('loadProducts', () => {
  it('stores the catalog', async () => {
    mockFetch({ body: [aProduct()] })
    const store = makeStore()

    await store.dispatch(loadProducts())

    expect(store.getState().products).toEqual({
      items: [aProduct()],
      status: 'succeeded',
      error: null,
    })
  })

  it.each([
    [
      'the API is unreachable',
      { reject: true as const },
      PRODUCTS_OFFLINE_ERROR,
    ],
    [
      'the API fails',
      { status: 500, body: { code: 'UNEXPECTED_ERROR', message: 'x' } },
      PRODUCTS_LOAD_ERROR,
    ],
  ])('stores a message when %s', async (_, answer, message) => {
    mockFetch(answer)
    const store = makeStore()

    await store.dispatch(loadProducts())

    expect(store.getState().products).toMatchObject({
      status: 'failed',
      error: message,
    })
  })

  it('does not start a second load while one runs', async () => {
    const fetch = mockFetch({ body: [] })
    const store = makeStore({
      products: { ...initialProductsState, status: 'loading' },
    })

    await store.dispatch(loadProducts())

    expect(fetch).not.toHaveBeenCalled()
  })
})

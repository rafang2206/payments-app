import { aProduct } from '../../../test/fixtures/state'
import { makeStore } from '../../app/store'
import {
  productUpdated,
  productsFailed,
  productsReceived,
  productsRequested,
  selectProductById,
  selectProducts,
  selectProductsError,
  selectProductsStatus,
} from './productsSlice'

describe('productsSlice', () => {
  it('starts empty and idle', () => {
    const state = makeStore().getState()

    expect(selectProducts(state)).toEqual([])
    expect(selectProductsStatus(state)).toBe('idle')
    expect(selectProductsError(state)).toBeNull()
  })

  it('tracks a successful load', () => {
    const store = makeStore()
    const products = [aProduct(), aProduct({ id: 'prod-2' })]

    store.dispatch(productsRequested())
    expect(selectProductsStatus(store.getState())).toBe('loading')

    store.dispatch(productsReceived(products))
    expect(selectProductsStatus(store.getState())).toBe('succeeded')
    expect(selectProducts(store.getState())).toEqual(products)
  })

  it('tracks a failed load and clears the error on retry', () => {
    const store = makeStore()

    store.dispatch(productsFailed('Network error'))
    expect(selectProductsStatus(store.getState())).toBe('failed')
    expect(selectProductsError(store.getState())).toBe('Network error')

    store.dispatch(productsRequested())
    expect(selectProductsError(store.getState())).toBeNull()
  })

  it('updates a known product, e.g. its stock after a payment', () => {
    const store = makeStore()
    store.dispatch(productsReceived([aProduct({ availableStock: 5 })]))

    store.dispatch(productUpdated(aProduct({ availableStock: 4 })))

    expect(selectProducts(store.getState())).toEqual([
      aProduct({ availableStock: 4 }),
    ])
  })

  it('adds a product it did not have', () => {
    const store = makeStore()

    store.dispatch(productUpdated(aProduct()))

    expect(selectProducts(store.getState())).toEqual([aProduct()])
  })

  it('selects a product by id', () => {
    const store = makeStore()
    store.dispatch(productsReceived([aProduct()]))

    expect(selectProductById(store.getState(), 'prod-1')).toEqual(aProduct())
    expect(selectProductById(store.getState(), 'missing')).toBeNull()
    expect(selectProductById(store.getState(), null)).toBeNull()
  })
})

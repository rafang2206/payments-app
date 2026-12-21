import type { AppDispatch, RootState } from '#/app/store'
import { ApiError } from '#/shared/lib/http'
import { fetchProducts } from './productsApi'
import {
  productsFailed,
  productsReceived,
  productsRequested,
  selectProductsStatus,
} from './productsSlice'

/** What the screen says when the catalog cannot be loaded. */
export const PRODUCTS_LOAD_ERROR = 'No pudimos cargar los productos.'
export const PRODUCTS_OFFLINE_ERROR =
  'No hay conexión con la tienda. Revisa tu conexión e inténtalo de nuevo.'

/** Loads the catalog, unless a load is already running. */
export function loadProducts() {
  return async (dispatch: AppDispatch, getState: () => RootState) => {
    if (selectProductsStatus(getState()) === 'loading') {
      return
    }
    dispatch(productsRequested())
    try {
      dispatch(productsReceived(await fetchProducts()))
    } catch (error) {
      dispatch(
        productsFailed(
          error instanceof ApiError && error.code === 'NETWORK_ERROR'
            ? PRODUCTS_OFFLINE_ERROR
            : PRODUCTS_LOAD_ERROR,
        ),
      )
    }
  }
}

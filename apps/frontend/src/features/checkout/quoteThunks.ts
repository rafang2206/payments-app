import type { AppDispatch, RootState } from '#/app/store'
import { ApiError } from '#/shared/lib/http'
import { fetchQuote } from './quoteApi'
import {
  quoteFailed,
  quoteReceived,
  quoteRequested,
  selectQuote,
} from './quoteSlice'

export const QUOTE_ERROR = 'No pudimos calcular el total de tu compra.'
export const QUOTE_OFFLINE_ERROR =
  'No pudimos calcular el total. Revisa tu conexión.'
export const QUOTE_OUT_OF_STOCK_ERROR =
  'Ya no hay unidades suficientes de este producto.'

const messageFor = (error: unknown) => {
  if (error instanceof ApiError && error.code === 'INSUFFICIENT_STOCK') {
    return QUOTE_OUT_OF_STOCK_ERROR
  }
  if (error instanceof ApiError && error.code === 'NETWORK_ERROR') {
    return QUOTE_OFFLINE_ERROR
  }
  return QUOTE_ERROR
}

/**
 * Asks the server for the amounts of this purchase. Skips the call while
 * one runs, or when the quote for the same product and quantity is there.
 */
export function loadQuote(productId: string, quantity: number) {
  return async (dispatch: AppDispatch, getState: () => RootState) => {
    const { status, quote } = selectQuote(getState())
    const same = quote?.productId === productId && quote.quantity === quantity
    if (status === 'loading' || (status === 'succeeded' && same)) {
      return
    }
    dispatch(quoteRequested())
    try {
      dispatch(quoteReceived(await fetchQuote(productId, quantity)))
    } catch (error) {
      dispatch(quoteFailed(messageFor(error)))
    }
  }
}

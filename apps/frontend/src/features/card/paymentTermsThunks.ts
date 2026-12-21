import type { AppDispatch, RootState } from '#/app/store'
import { fetchAcceptanceContracts } from './paymentTermsApi'
import {
  paymentTermsFailed,
  paymentTermsReceived,
  paymentTermsRequested,
  selectPaymentTerms,
} from './paymentTermsSlice'

export const PAYMENT_TERMS_ERROR =
  'No pudimos cargar los términos de la pasarela de pagos.'

/**
 * Loads the merchant's contracts, unless they are loaded and not used yet:
 * after a payment they are asked for again (see `paymentTermsSlice`).
 */
export function loadPaymentTerms() {
  return async (dispatch: AppDispatch, getState: () => RootState) => {
    const { status } = selectPaymentTerms(getState())
    if (status === 'loading' || status === 'succeeded') {
      return
    }
    dispatch(paymentTermsRequested())
    try {
      dispatch(paymentTermsReceived(await fetchAcceptanceContracts()))
    } catch {
      dispatch(paymentTermsFailed(PAYMENT_TERMS_ERROR))
    }
  }
}

import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import { checkoutReset } from '#/features/checkout/checkoutSlice'
import type { RequestStatus } from '#/features/products/productsSlice'
import { cardTokenSpent } from './cardSlice'
import type { AcceptanceContracts } from './paymentTermsApi'

/**
 * The merchant's contracts, loaded from the gateway before paying. In
 * memory only: they are asked for again after a refresh. Their acceptance
 * tokens are good for one payment only, so they are dropped once a payment
 * uses them, and the next card form asks for new ones.
 */
export interface PaymentTermsState {
  status: RequestStatus
  contracts: AcceptanceContracts | null
  error: string | null
}

export const initialPaymentTermsState: PaymentTermsState = {
  status: 'idle',
  contracts: null,
  error: null,
}

const paymentTermsSlice = createSlice({
  name: 'paymentTerms',
  initialState: initialPaymentTermsState,
  reducers: {
    paymentTermsRequested(state) {
      state.status = 'loading'
      state.error = null
    },
    paymentTermsReceived(state, action: PayloadAction<AcceptanceContracts>) {
      state.status = 'succeeded'
      state.contracts = action.payload
    },
    paymentTermsFailed(state, action: PayloadAction<string>) {
      state.status = 'failed'
      state.error = action.payload
    },
  },
  extraReducers: (builder) => {
    builder.addCase(cardTokenSpent, () => initialPaymentTermsState)
    builder.addCase(checkoutReset, () => initialPaymentTermsState)
  },
  selectors: {
    selectPaymentTerms: (state) => state,
  },
})

export const {
  paymentTermsRequested,
  paymentTermsReceived,
  paymentTermsFailed,
} = paymentTermsSlice.actions
export const { selectPaymentTerms } = paymentTermsSlice.selectors
export default paymentTermsSlice

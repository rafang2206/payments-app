import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import type { RequestStatus } from '#/features/products/productsSlice'
import { checkoutReset } from './checkoutSlice'
import type { PurchaseQuote } from './quoteApi'

/**
 * The summary's amounts, from the server. In memory only: they are asked for
 * again after a refresh, so they are never stale.
 */
export interface QuoteState {
  status: RequestStatus
  quote: PurchaseQuote | null
  error: string | null
}

export const initialQuoteState: QuoteState = {
  status: 'idle',
  quote: null,
  error: null,
}

const quoteSlice = createSlice({
  name: 'quote',
  initialState: initialQuoteState,
  reducers: {
    quoteRequested(state) {
      state.status = 'loading'
      state.error = null
    },
    quoteReceived(state, action: PayloadAction<PurchaseQuote>) {
      state.status = 'succeeded'
      state.quote = action.payload
    },
    quoteFailed(state, action: PayloadAction<string>) {
      state.status = 'failed'
      state.quote = null
      state.error = action.payload
    },
  },
  extraReducers: (builder) => {
    // After a purchase the stock changed: the next summary asks again.
    builder.addCase(checkoutReset, () => initialQuoteState)
  },
  selectors: {
    selectQuote: (state) => state,
  },
})

export const { quoteRequested, quoteReceived, quoteFailed } = quoteSlice.actions
export const { selectQuote } = quoteSlice.selectors
export default quoteSlice

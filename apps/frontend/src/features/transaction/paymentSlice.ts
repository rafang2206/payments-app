import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import {
  checkoutCancelled,
  checkoutReset,
  checkoutStarted,
  detailsSubmitted,
} from '../checkout/checkoutSlice'

/**
 * - `processing`: paying, or reading the status of a sent payment.
 * - `stalled`: the payment was sent but has not settled after a while.
 * - `failed`: it could not be paid; `error` says why and what to do.
 */
export type PaymentProgress = 'idle' | 'processing' | 'stalled' | 'failed'

/** The progress of "Pay". In memory only: a refresh resumes from the transaction. */
export interface PaymentState {
  status: PaymentProgress
  error: string | null
}

export const initialPaymentState: PaymentState = { status: 'idle', error: null }

const paymentSlice = createSlice({
  name: 'payment',
  initialState: initialPaymentState,
  reducers: {
    paymentStarted(state) {
      state.status = 'processing'
      state.error = null
    },
    paymentFailed(state, action: PayloadAction<string>) {
      state.status = 'failed'
      state.error = action.payload
    },
    paymentStalled(state) {
      state.status = 'stalled'
    },
    paymentSettled() {
      return initialPaymentState
    },
  },
  extraReducers: (builder) => {
    // New card details, or leaving or restarting the flow, start from scratch.
    for (const action of [
      detailsSubmitted,
      checkoutStarted,
      checkoutCancelled,
      checkoutReset,
    ]) {
      builder.addCase(action, () => initialPaymentState)
    }
  },
  selectors: {
    selectPayment: (state) => state,
  },
})

export const { paymentStarted, paymentFailed, paymentStalled, paymentSettled } =
  paymentSlice.actions
export const { selectPayment } = paymentSlice.selectors
export default paymentSlice

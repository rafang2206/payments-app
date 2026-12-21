import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import { checkoutReset } from '../checkout/checkoutSlice'

export const TRANSACTION_STATUSES = [
  'PENDING',
  'APPROVED',
  'DECLINED',
  'ERROR',
  'VOIDED',
] as const
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number]

/** Amount breakdown, always computed by the backend, in cents of COP. */
export interface TransactionAmounts {
  productInCents: number
  baseFeeInCents: number
  deliveryFeeInCents: number
  totalInCents: number
}

export interface Transaction {
  id: string
  reference: string
  status: TransactionStatus
  /** The gateway's explanation of a final status, e.g. why it was declined. */
  statusMessage: string | null
  amounts: TransactionAmounts
  /**
   * Whether the payment was sent. From then on it is never sent again: a
   * refresh only resumes reading its status.
   */
  paymentSent: boolean
}

export interface TransactionState {
  current: Transaction | null
}

export const initialTransactionState: TransactionState = { current: null }

const transactionSlice = createSlice({
  name: 'transaction',
  initialState: initialTransactionState,
  reducers: {
    transactionCreated(state, action: PayloadAction<Transaction>) {
      state.current = action.payload
    },
    /** The payment request reached the backend: it is never sent again. */
    paymentSent(state, action: PayloadAction<{ id: string }>) {
      if (state.current?.id === action.payload.id) {
        state.current.paymentSent = true
      }
    },
    transactionStatusChanged(
      state,
      action: PayloadAction<{
        id: string
        status: TransactionStatus
        statusMessage: string | null
      }>,
    ) {
      if (state.current?.id === action.payload.id) {
        state.current.status = action.payload.status
        state.current.statusMessage = action.payload.statusMessage
      }
    },
    /** A purchase that can no longer be paid (its reservation ended). */
    transactionDiscarded() {
      return initialTransactionState
    },
  },
  extraReducers: (builder) => {
    builder.addCase(checkoutReset, () => initialTransactionState)
  },
  selectors: {
    selectTransaction: (state) => state.current,
    selectIsTransactionPending: (state) => state.current?.status === 'PENDING',
    /** A payment sent and not settled yet: its status is being read. */
    selectIsPaymentInFlight: (state) =>
      state.current?.status === 'PENDING' && state.current.paymentSent,
  },
})

export const {
  transactionCreated,
  paymentSent,
  transactionStatusChanged,
  transactionDiscarded,
} = transactionSlice.actions
export const {
  selectTransaction,
  selectIsTransactionPending,
  selectIsPaymentInFlight,
} = transactionSlice.selectors
export default transactionSlice

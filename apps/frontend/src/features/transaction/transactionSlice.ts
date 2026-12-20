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
  amounts: TransactionAmounts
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
    transactionStatusChanged(
      state,
      action: PayloadAction<{ id: string; status: TransactionStatus }>,
    ) {
      if (state.current?.id === action.payload.id) {
        state.current.status = action.payload.status
      }
    },
  },
  extraReducers: (builder) => {
    builder.addCase(checkoutReset, () => initialTransactionState)
  },
  selectors: {
    selectTransaction: (state) => state.current,
    selectIsTransactionPending: (state) => state.current?.status === 'PENDING',
  },
})

export const { transactionCreated, transactionStatusChanged } =
  transactionSlice.actions
export const { selectTransaction, selectIsTransactionPending } =
  transactionSlice.selectors
export default transactionSlice

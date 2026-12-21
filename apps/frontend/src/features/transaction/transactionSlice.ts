import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import { checkoutReset } from '../checkout/checkoutSlice'
import type { Customer, Delivery } from '../checkout/checkoutSlice'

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
   * Whether the payment was sent, or is being sent: it is set just before the
   * request leaves. From then on it is never sent again; a refresh only
   * resumes reading its status.
   */
  paymentSent: boolean
  /**
   * What was bought (see `purchaseKeyOf`). A purchase not paid yet is paid
   * again with a new card only while this is unchanged, instead of opening
   * another one that would reserve the units twice.
   */
  purchaseKey: string
}

/** Identifies a purchase: same product, quantity, customer and delivery. */
export function purchaseKeyOf(purchase: {
  productId: string
  quantity: number
  customer: Customer
  delivery: Delivery
}): string {
  const { productId, quantity, customer, delivery } = purchase
  return JSON.stringify([
    productId,
    quantity,
    customer.fullName,
    customer.email,
    customer.phone,
    delivery.address,
    delivery.city,
    delivery.region,
    delivery.postalCode,
  ])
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
    /** The payment is about to be sent: it is never sent again. */
    paymentSent(state, action: PayloadAction<{ id: string }>) {
      if (state.current?.id === action.payload.id) {
        state.current.paymentSent = true
      }
    },
    /**
     * The payment never reached the gateway (or the gateway refused it
     * before charging): the purchase can be paid again.
     */
    paymentNotSent(state, action: PayloadAction<{ id: string }>) {
      if (state.current?.id === action.payload.id) {
        state.current.paymentSent = false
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
  paymentNotSent,
  transactionStatusChanged,
  transactionDiscarded,
} = transactionSlice.actions
export const {
  selectTransaction,
  selectIsTransactionPending,
  selectIsPaymentInFlight,
} = transactionSlice.selectors
export default transactionSlice

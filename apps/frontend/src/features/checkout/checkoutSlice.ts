import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'

/**
 * Steps of the flow. The fifth screen is the product page again, so after
 * the result the flow goes back to `product`.
 */
export const CHECKOUT_STEPS = [
  'product',
  'details',
  'summary',
  'result',
] as const
export type CheckoutStep = (typeof CHECKOUT_STEPS)[number]

export interface Customer {
  fullName: string
  email: string
  phone: string
}

export interface Delivery {
  address: string
  city: string
  region: string
  postalCode: string
}

export interface CheckoutState {
  step: CheckoutStep
  productId: string | null
  quantity: number
  customer: Customer | null
  delivery: Delivery | null
}

export const initialCheckoutState: CheckoutState = {
  step: 'product',
  productId: null,
  quantity: 1,
  customer: null,
  delivery: null,
}

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState: initialCheckoutState,
  reducers: {
    /** "Pay with credit card": opens the card and delivery form. */
    checkoutStarted(
      state,
      action: PayloadAction<{ productId: string; quantity: number }>,
    ) {
      if (state.productId !== action.payload.productId) {
        state.customer = null
        state.delivery = null
      }
      state.productId = action.payload.productId
      state.quantity = action.payload.quantity
      state.step = 'details'
    },
    /** Form completed: shows the payment summary. */
    detailsSubmitted(
      state,
      action: PayloadAction<{ customer: Customer; delivery: Delivery }>,
    ) {
      state.customer = action.payload.customer
      state.delivery = action.payload.delivery
      state.step = 'summary'
    },
    /** Back from the summary to edit the form; the data is kept. */
    detailsEditRequested(state) {
      state.step = 'details'
    },
    /** Closes the form without paying; the data is kept for later. */
    checkoutCancelled(state) {
      state.step = 'product'
    },
    /** The payment has a result to show. */
    resultShown(state) {
      state.step = 'result'
    },
    /**
     * Ends the flow and returns to the product page. The other slices listen
     * to this action to clear the card and the transaction too.
     */
    checkoutReset() {
      return initialCheckoutState
    },
  },
  selectors: {
    selectCheckout: (state) => state,
    selectCheckoutStep: (state) => state.step,
  },
})

export const {
  checkoutStarted,
  detailsSubmitted,
  detailsEditRequested,
  checkoutCancelled,
  resultShown,
  checkoutReset,
} = checkoutSlice.actions
export const { selectCheckout, selectCheckoutStep } = checkoutSlice.selectors
export default checkoutSlice

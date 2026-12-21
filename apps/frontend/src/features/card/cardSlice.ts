import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import { checkoutReset } from '../checkout/checkoutSlice'
import type { CardBrand } from '#/shared/lib/card'

export type { CardBrand }

/**
 * The tokenized card. This slice lives ONLY in memory: it is excluded from
 * persistence, so nothing about the card ever reaches localStorage. The card
 * number, CVC, holder and expiry never enter the store at all.
 */
export interface CardState {
  /** Single-use token returned by the payment gateway. */
  token: string | null
  brand: CardBrand | null
  /** Shown in the summary as "•••• 4242". */
  lastFour: string | null
  installments: number
}

export const initialCardState: CardState = {
  token: null,
  brand: null,
  lastFour: null,
  installments: 1,
}

const cardSlice = createSlice({
  name: 'card',
  initialState: initialCardState,
  reducers: {
    cardTokenized(
      _state,
      action: PayloadAction<{
        token: string
        brand: CardBrand
        lastFour: string
        installments: number
      }>,
    ) {
      return action.payload
    },
    cardCleared() {
      return initialCardState
    },
  },
  extraReducers: (builder) => {
    builder.addCase(checkoutReset, () => initialCardState)
  },
  selectors: {
    selectCard: (state) => state,
    selectHasCardToken: (state) => state.token !== null,
  },
})

export const { cardTokenized, cardCleared } = cardSlice.actions
export const { selectCard, selectHasCardToken } = cardSlice.selectors
export default cardSlice

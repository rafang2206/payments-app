import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'

export interface Product {
  id: string
  name: string
  description: string
  priceInCents: number
  /** Units that can be bought now: physical stock minus active reservations. */
  availableStock: number
  imageUrl: string
}

export type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed'

export interface ProductsState {
  items: Array<Product>
  status: RequestStatus
  error: string | null
}

export const initialProductsState: ProductsState = {
  items: [],
  status: 'idle',
  error: null,
}

const productsSlice = createSlice({
  name: 'products',
  initialState: initialProductsState,
  reducers: {
    productsRequested(state) {
      state.status = 'loading'
      state.error = null
    },
    productsReceived(state, action: PayloadAction<Array<Product>>) {
      state.items = action.payload
      state.status = 'succeeded'
    },
    productsFailed(state, action: PayloadAction<string>) {
      state.status = 'failed'
      state.error = action.payload
    },
    /** Refreshes one product, e.g. its stock after a payment. */
    productUpdated(state, action: PayloadAction<Product>) {
      const index = state.items.findIndex((p) => p.id === action.payload.id)
      if (index === -1) state.items.push(action.payload)
      else state.items[index] = action.payload
    },
  },
  selectors: {
    selectProducts: (state) => state.items,
    selectProductsStatus: (state) => state.status,
    selectProductsError: (state) => state.error,
    selectProductById: (state, id: string | null) =>
      state.items.find((product) => product.id === id) ?? null,
  },
})

export const {
  productsRequested,
  productsReceived,
  productsFailed,
  productUpdated,
} = productsSlice.actions
export const {
  selectProducts,
  selectProductsStatus,
  selectProductsError,
  selectProductById,
} = productsSlice.selectors
export default productsSlice

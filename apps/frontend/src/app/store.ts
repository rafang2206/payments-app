import { combineSlices, configureStore } from '@reduxjs/toolkit'
import cardSlice from '../features/card/cardSlice'
import paymentTermsSlice from '../features/card/paymentTermsSlice'
import quoteSlice from '../features/checkout/quoteSlice'
import paymentSlice from '../features/transaction/paymentSlice'
import checkoutSlice from '../features/checkout/checkoutSlice'
import productsSlice from '../features/products/productsSlice'
import transactionSlice from '../features/transaction/transactionSlice'
import {
  getBrowserStorage,
  loadPersistedState,
  savePersistedState,
} from './persistence'

const rootReducer = combineSlices(
  productsSlice,
  checkoutSlice,
  cardSlice,
  paymentSlice,
  paymentTermsSlice,
  quoteSlice,
  transactionSlice,
)

export type RootState = ReturnType<typeof rootReducer>

/** Builds a store; tests pass their own preloaded state. */
export function makeStore(preloadedState?: Partial<RootState>) {
  return configureStore({ reducer: rootReducer, preloadedState })
}

export type AppStore = ReturnType<typeof makeStore>
export type AppDispatch = AppStore['dispatch']

/**
 * Saves the whitelisted slices whenever they change, so the flow can resume
 * after a refresh. Returns a function that stops saving.
 */
export function persistStore(
  store: AppStore,
  storage: Storage | null = getBrowserStorage(),
): () => void {
  let { checkout, transaction } = store.getState()
  return store.subscribe(() => {
    const state = store.getState()
    if (state.checkout === checkout && state.transaction === transaction) {
      return
    }
    ;({ checkout, transaction } = state)
    savePersistedState({ checkout, transaction }, storage)
  })
}

/** The app's store: restored from localStorage and saved back on change. */
export function setupStore(
  storage: Storage | null = getBrowserStorage(),
): AppStore {
  const store = makeStore(loadPersistedState(storage))
  persistStore(store, storage)
  return store
}

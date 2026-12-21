import { CHECKOUT_STEPS } from '../features/checkout/checkoutSlice'
import { TRANSACTION_STATUSES } from '../features/transaction/transactionSlice'
import type { CheckoutState } from '../features/checkout/checkoutSlice'
import type { TransactionState } from '../features/transaction/transactionSlice'

/**
 * What survives a page refresh. This is a whitelist: only the progress of the
 * flow and the transaction are saved. The `card` slice is deliberately left
 * out, so no card data or card token ever reaches localStorage.
 */
export interface PersistedState {
  checkout: CheckoutState
  transaction: TransactionState
}

export const STORAGE_KEY = 'payments-app:state'
/** Bump when PersistedState changes shape: older saved data is discarded. */
export const STORAGE_VERSION = 3

interface StoredEnvelope {
  version: number
  state: PersistedState
}

/** localStorage, or null where it is unavailable or blocked. */
export function getBrowserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isStringOrNull = (value: unknown) =>
  value === null || typeof value === 'string'

const hasStringFields = (value: unknown, fields: Array<string>) =>
  isObject(value) && fields.every((field) => typeof value[field] === 'string')

function isCheckoutState(value: unknown): value is CheckoutState {
  return (
    isObject(value) &&
    (CHECKOUT_STEPS as ReadonlyArray<unknown>).includes(value.step) &&
    isStringOrNull(value.productId) &&
    Number.isInteger(value.quantity) &&
    (value.quantity as number) > 0 &&
    (value.customer === null ||
      hasStringFields(value.customer, ['fullName', 'email', 'phone'])) &&
    (value.delivery === null ||
      hasStringFields(value.delivery, [
        'address',
        'city',
        'region',
        'postalCode',
      ]))
  )
}

const AMOUNT_FIELDS = [
  'productInCents',
  'baseFeeInCents',
  'deliveryFeeInCents',
  'totalInCents',
]

function isTransaction(value: unknown): boolean {
  if (!isObject(value) || !hasStringFields(value, ['id', 'reference'])) {
    return false
  }
  const { status, amounts } = value
  return (
    (TRANSACTION_STATUSES as ReadonlyArray<unknown>).includes(status) &&
    isStringOrNull(value.statusMessage) &&
    typeof value.paymentSent === 'boolean' &&
    typeof value.purchaseKey === 'string' &&
    isObject(amounts) &&
    AMOUNT_FIELDS.every((field) => Number.isInteger(amounts[field]))
  )
}

function isTransactionState(value: unknown): value is TransactionState {
  return (
    isObject(value) && (value.current === null || isTransaction(value.current))
  )
}

/**
 * Reads the saved state. Returns undefined, and removes the saved entry, when
 * it is missing, from another version, corrupt or tampered with, so the app
 * simply starts from scratch instead of crashing.
 */
export function loadPersistedState(
  storage: Storage | null = getBrowserStorage(),
): PersistedState | undefined {
  if (!storage) return undefined
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw === null) return undefined
    const envelope: unknown = JSON.parse(raw)
    if (
      isObject(envelope) &&
      envelope.version === STORAGE_VERSION &&
      isObject(envelope.state) &&
      isCheckoutState(envelope.state.checkout) &&
      isTransactionState(envelope.state.transaction)
    ) {
      return {
        checkout: envelope.state.checkout,
        transaction: envelope.state.transaction,
      }
    }
    storage.removeItem(STORAGE_KEY)
    return undefined
  } catch {
    return undefined
  }
}

/** Saves only the whitelisted slices. Storage errors (quota, blocked) are ignored. */
export function savePersistedState(
  state: PersistedState,
  storage: Storage | null = getBrowserStorage(),
): void {
  if (!storage) return
  const envelope: StoredEnvelope = {
    version: STORAGE_VERSION,
    state: { checkout: state.checkout, transaction: state.transaction },
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(envelope))
  } catch {
    // The flow still works without persistence; it just won't survive a refresh.
  }
}

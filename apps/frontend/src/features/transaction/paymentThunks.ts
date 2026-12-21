import type { AppDispatch, RootState } from '#/app/store'
import { cardTokenSpent, selectCard } from '#/features/card/cardSlice'
import {
  checkoutReset,
  detailsEditRequested,
  resultShown,
  selectCheckout,
} from '#/features/checkout/checkoutSlice'
import { loadProducts } from '#/features/products/productsThunks'
import { ApiError } from '#/shared/lib/http'
import {
  paymentFailed,
  paymentSettled,
  paymentStalled,
  paymentStarted,
  selectPayment,
} from './paymentSlice'
import {
  createTransaction,
  fetchTransactionStatus,
  payTransaction,
  saveCustomer,
} from './transactionApi'
import type { PaymentStatus } from './transactionApi'
import {
  paymentNotSent,
  paymentSent,
  purchaseKeyOf,
  selectIsPaymentInFlight,
  selectTransaction,
  transactionCreated,
  transactionDiscarded,
  transactionStatusChanged,
} from './transactionSlice'

export const PAY_ERROR = 'No pudimos procesar el pago. Inténtalo de nuevo.'
export const PAY_OFFLINE_ERROR =
  'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.'
export const PAY_OUT_OF_STOCK_ERROR =
  'Ya no hay unidades suficientes de este producto.'
export const PAY_EXPIRED_ERROR =
  'Tu reserva venció antes de pagar. Inténtalo de nuevo.'
export const PAY_CARD_REJECTED_ERROR =
  'La pasarela rechazó el pago. Revisa los datos de tu tarjeta e inténtalo de nuevo.'
export const PAY_NOT_SENT_ERROR =
  'Tu pago no llegó a enviarse y no se hizo ningún cobro. Ingresa tu tarjeta de nuevo para pagar.'
export const PAY_MISSING_DATA_ERROR =
  'Faltan datos para pagar. Revisa tus datos e inténtalo de nuevo.'

/**
 * Failures after which the payment may exist at the gateway (it timed out,
 * the answer was lost, or it had already been sent): its status is read
 * instead of paying again.
 */
const UNCERTAIN = new Set([
  'NETWORK_ERROR',
  'HTTP_ERROR',
  'INVALID_RESPONSE',
  'INTERNAL_ERROR',
  'PAYMENT_GATEWAY_TIMEOUT',
  'PAYMENT_GATEWAY_UNAVAILABLE',
  'PAYMENT_GATEWAY_INVALID_RESPONSE',
  'PAYMENT_GATEWAY_NOT_FOUND',
  'TRANSACTION_ALREADY_PROCESSED',
])

const codeOf = (error: unknown) =>
  error instanceof ApiError ? error.code : 'UNKNOWN'

export interface PollOptions {
  /** Pause between status reads. */
  intervalMs: number
  /** Reads before giving up and offering to check again. */
  attempts: number
  wait: (ms: number) => Promise<void>
}

const defaultPolling: PollOptions = {
  intervalMs: 3000,
  attempts: 20,
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}

type Thunk = (dispatch: AppDispatch, getState: () => RootState) => Promise<void>

/** Applies a status; a final one ends the flow on the result screen. */
function settle(id: string, payment: PaymentStatus): Thunk {
  return async (dispatch) => {
    const { status, statusMessage } = payment
    dispatch(transactionStatusChanged({ id, status, statusMessage }))
    if (status !== 'PENDING') {
      dispatch(paymentSettled())
      dispatch(resultShown())
    }
  }
}

/**
 * The payment never reached the gateway (the page was reloaded before it
 * left, or the request was lost): nothing was charged, so the same purchase
 * is paid again once the card is entered anew.
 */
function notSent(id: string): Thunk {
  return async (dispatch) => {
    dispatch(paymentNotSent({ id }))
    dispatch(cardTokenSpent())
    dispatch(paymentFailed(PAY_NOT_SENT_ERROR))
    dispatch(detailsEditRequested())
  }
}

/** Reads the status of a sent payment until it is final, or gives up. */
function pollStatus(id: string, options: PollOptions): Thunk {
  return async (dispatch, getState) => {
    for (let attempt = 0; attempt < options.attempts; attempt++) {
      await options.wait(options.intervalMs)
      let read: PaymentStatus
      try {
        read = await fetchTransactionStatus(id)
      } catch {
        // A failed read is retried on the next attempt.
        continue
      }
      if (read.status === 'PENDING' && !read.paymentSent) {
        await dispatch(notSent(id))
        return
      }
      await dispatch(settle(id, read))
      if (!selectIsPaymentInFlight(getState())) {
        return
      }
    }
    dispatch(paymentStalled())
  }
}

/**
 * "Pay": saves the customer, opens the purchase (which reserves the units),
 * and charges it once with the card token, which is then dropped. A payment
 * still `PENDING` is followed until it is final. A payment already sent is
 * never sent again: its status is read instead. A purchase opened earlier
 * and not paid (after a refresh or a refused card) is paid again, unless what
 * is bought changed, so the units are not reserved twice.
 */
export function payPurchase(options: Partial<PollOptions> = {}) {
  const polling = { ...defaultPolling, ...options }
  return async (dispatch: AppDispatch, getState: () => RootState) => {
    const state = getState()
    if (selectPayment(state).status === 'processing') {
      return
    }
    const inFlight = selectTransaction(state)
    if (inFlight && selectIsPaymentInFlight(state)) {
      dispatch(paymentStarted())
      await dispatch(pollStatus(inFlight.id, polling))
      return
    }

    const card = selectCard(state)
    const { productId, quantity, customer, delivery } = selectCheckout(state)
    if (
      !card.token ||
      !card.acceptanceToken ||
      !card.personalDataAuthToken ||
      !productId ||
      !customer ||
      !delivery
    ) {
      dispatch(paymentFailed(PAY_MISSING_DATA_ERROR))
      return
    }
    dispatch(paymentStarted())

    const purchaseKey = purchaseKeyOf({
      productId,
      quantity,
      customer,
      delivery,
    })
    const unpaid = selectTransaction(state)
    let id: string
    // Nothing is charged yet: any failure here can simply be retried.
    try {
      if (
        unpaid?.status === 'PENDING' &&
        !unpaid.paymentSent &&
        unpaid.purchaseKey === purchaseKey
      ) {
        id = unpaid.id
      } else {
        const customerId = await saveCustomer(customer)
        const transaction = await createTransaction({
          productId,
          customerId,
          quantity,
          delivery,
        })
        dispatch(transactionCreated({ ...transaction, purchaseKey }))
        id = transaction.id
      }
    } catch (error) {
      const code = codeOf(error)
      dispatch(
        paymentFailed(
          code === 'INSUFFICIENT_STOCK'
            ? PAY_OUT_OF_STOCK_ERROR
            : code === 'NETWORK_ERROR'
              ? PAY_OFFLINE_ERROR
              : PAY_ERROR,
        ),
      )
      return
    }

    // Marked before it leaves: if the page is reloaded meanwhile, its status
    // is read instead of paying again.
    dispatch(paymentSent({ id }))
    let result: PaymentStatus
    try {
      result = await payTransaction(id, {
        cardToken: card.token,
        installments: card.installments,
        acceptanceToken: card.acceptanceToken,
        personalDataAuthToken: card.personalDataAuthToken,
      })
    } catch (error) {
      const code = codeOf(error)
      if (UNCERTAIN.has(code)) {
        // It may have been charged: follow it, never send it again.
        dispatch(cardTokenSpent())
        await dispatch(pollStatus(id, polling))
      } else if (code === 'PAYMENT_GATEWAY_REJECTED') {
        // The token was refused before charging: a new one is needed, and
        // the same purchase (with its reservation) is paid with it.
        dispatch(paymentNotSent({ id }))
        dispatch(cardTokenSpent())
        dispatch(paymentFailed(PAY_CARD_REJECTED_ERROR))
        dispatch(detailsEditRequested())
      } else if (
        code === 'RESERVATION_EXPIRED' ||
        code === 'TRANSACTION_NOT_FOUND'
      ) {
        // That purchase is over: the next attempt opens a new one.
        dispatch(transactionDiscarded())
        dispatch(
          paymentFailed(
            code === 'RESERVATION_EXPIRED' ? PAY_EXPIRED_ERROR : PAY_ERROR,
          ),
        )
      } else {
        // Refused before charging: it can be paid again as it is.
        dispatch(paymentNotSent({ id }))
        dispatch(paymentFailed(PAY_ERROR))
      }
      return
    }

    // The token was used: it is dropped from memory.
    dispatch(cardTokenSpent())
    await dispatch(settle(id, result))
    if (result.status === 'PENDING') {
      await dispatch(pollStatus(id, polling))
    }
  }
}

/** After a refresh: follows a payment that was sent and is not final yet. */
export function resumePayment(options: Partial<PollOptions> = {}) {
  const polling = { ...defaultPolling, ...options }
  return async (dispatch: AppDispatch, getState: () => RootState) => {
    const state = getState()
    const transaction = selectTransaction(state)
    if (
      !transaction ||
      !selectIsPaymentInFlight(state) ||
      selectPayment(state).status === 'processing'
    ) {
      return
    }
    dispatch(paymentStarted())
    await dispatch(pollStatus(transaction.id, polling))
  }
}

/**
 * "Back to the products": ends the flow (checkout, card and transaction are
 * cleared) and reloads the catalog, so the stock shown is the one after the
 * purchase.
 */
export function finishPurchase() {
  return async (dispatch: AppDispatch) => {
    dispatch(checkoutReset())
    await dispatch(loadProducts())
  }
}

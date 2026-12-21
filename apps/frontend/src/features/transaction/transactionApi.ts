import type { Customer, Delivery } from '#/features/checkout/checkoutSlice'
import { ApiError, apiRequest } from '#/shared/lib/http'
import { TRANSACTION_STATUSES } from './transactionSlice'
import type { Transaction, TransactionStatus } from './transactionSlice'

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

const invalid = (what: string) =>
  new ApiError('INVALID_RESPONSE', `Unexpected ${what} response`)

const record = (value: unknown) =>
  (typeof value === 'object' && value !== null ? value : {}) as Record<
    string,
    unknown
  >

const isStatus = (value: unknown): value is TransactionStatus =>
  (TRANSACTION_STATUSES as ReadonlyArray<unknown>).includes(value)

const statusMessageOf = (value: unknown) =>
  typeof value === 'string' ? value : null

/** `POST /customers`: creates the customer or updates it by email. */
export async function saveCustomer(customer: Customer): Promise<string> {
  const { id } = record(await apiRequest('/customers', json(customer)))
  if (typeof id !== 'string' || id === '') throw invalid('customer')
  return id
}

export interface NewPurchase {
  productId: string
  customerId: string
  quantity: number
  delivery: Delivery
}

/** A new purchase, before the app tags it with its `purchaseKey`. */
export type CreatedTransaction = Omit<Transaction, 'purchaseKey'>

/** A purchase as the API returns it, reduced to what the app keeps. */
function toTransaction(body: unknown): CreatedTransaction {
  const t = record(body)
  const amounts = record(t.amounts)
  const cents = [
    amounts.productAmountInCents,
    amounts.baseFeeInCents,
    amounts.deliveryFeeInCents,
    amounts.totalInCents,
  ]
  if (
    typeof t.id !== 'string' ||
    typeof t.reference !== 'string' ||
    !isStatus(t.status) ||
    !cents.every((value) => Number.isInteger(value))
  ) {
    throw invalid('transaction')
  }
  const [productInCents, baseFeeInCents, deliveryFeeInCents, totalInCents] =
    cents as Array<number>
  return {
    id: t.id,
    reference: t.reference,
    status: t.status,
    statusMessage: statusMessageOf(t.statusMessage),
    amounts: {
      productInCents,
      baseFeeInCents,
      deliveryFeeInCents,
      totalInCents,
    },
    paymentSent: t.paymentSent === true,
  }
}

/**
 * `POST /transactions`: opens a `PENDING` purchase and reserves its units.
 * The server computes the amounts; an empty postal code is sent as none.
 */
export async function createTransaction(
  purchase: NewPurchase,
): Promise<CreatedTransaction> {
  const { postalCode, ...delivery } = purchase.delivery
  return toTransaction(
    await apiRequest(
      '/transactions',
      json({
        productId: purchase.productId,
        customerId: purchase.customerId,
        quantity: purchase.quantity,
        delivery: postalCode ? { ...delivery, postalCode } : delivery,
      }),
    ),
  )
}

export interface PaymentRequest {
  cardToken: string
  installments: number
  acceptanceToken: string
  personalDataAuthToken: string
}

export interface PaymentStatus {
  status: TransactionStatus
  statusMessage: string | null
  /**
   * Whether the payment reached the gateway. Only `false` when the API says
   * so: if in doubt it counts as sent, so it is never sent twice.
   */
  paymentSent: boolean
}

function toPaymentStatus(body: unknown): PaymentStatus {
  const { status, statusMessage, paymentSent } = record(body)
  if (!isStatus(status)) throw invalid('payment')
  return {
    status,
    statusMessage: statusMessageOf(statusMessage),
    paymentSent: paymentSent !== false,
  }
}

/**
 * `POST /transactions/:id/payment`: charges the purchase once with the card
 * token, which is not kept anywhere after this call.
 */
export async function payTransaction(
  id: string,
  payment: PaymentRequest,
): Promise<PaymentStatus> {
  return toPaymentStatus(
    await apiRequest(
      `/transactions/${encodeURIComponent(id)}/payment`,
      json(payment),
    ),
  )
}

/** `GET /transactions/:id`: the latest status, synced with the gateway. */
export async function fetchTransactionStatus(
  id: string,
): Promise<PaymentStatus> {
  return toPaymentStatus(
    await apiRequest(`/transactions/${encodeURIComponent(id)}`),
  )
}

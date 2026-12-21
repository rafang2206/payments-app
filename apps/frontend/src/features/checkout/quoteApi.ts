import { ApiError, apiRequest } from '#/shared/lib/http'

/** What the purchase costs, as the server computed it, in cents of COP. */
export interface PurchaseAmounts {
  productAmountInCents: number
  baseFeeInCents: number
  deliveryFeeInCents: number
  totalInCents: number
}

export interface PurchaseQuote {
  productId: string
  quantity: number
  unitPriceInCents: number
  amounts: PurchaseAmounts
}

const AMOUNT_FIELDS = [
  'productAmountInCents',
  'baseFeeInCents',
  'deliveryFeeInCents',
  'totalInCents',
] as const

const isQuote = (value: unknown): value is PurchaseQuote => {
  const q = (value ?? {}) as Record<string, unknown>
  const amounts = (q.amounts ?? {}) as Record<string, unknown>
  return (
    typeof q.productId === 'string' &&
    Number.isInteger(q.quantity) &&
    Number.isInteger(q.unitPriceInCents) &&
    AMOUNT_FIELDS.every(
      (field) =>
        Number.isInteger(amounts[field]) && (amounts[field] as number) >= 0,
    )
  )
}

/**
 * `POST /transactions/quote`: the amounts of the purchase, computed by the
 * server, for the summary. It reserves nothing.
 */
export async function fetchQuote(
  productId: string,
  quantity: number,
): Promise<PurchaseQuote> {
  const body = await apiRequest('/transactions/quote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId, quantity }),
  })
  if (!isQuote(body)) {
    throw new ApiError('INVALID_RESPONSE', 'Unexpected quote response')
  }
  return {
    productId: body.productId,
    quantity: body.quantity,
    unitPriceInCents: body.unitPriceInCents,
    amounts: {
      productAmountInCents: body.amounts.productAmountInCents,
      baseFeeInCents: body.amounts.baseFeeInCents,
      deliveryFeeInCents: body.amounts.deliveryFeeInCents,
      totalInCents: body.amounts.totalInCents,
    },
  }
}

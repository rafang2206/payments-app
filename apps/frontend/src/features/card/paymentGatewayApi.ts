import { env } from '#/shared/config'
import { ApiError, apiRequest, joinUrl } from '#/shared/lib/http'
import { encryptJwe } from '#/shared/lib/jwe'
import type { CardBrand } from '#/shared/lib/card'

/**
 * Card tokenization, from the browser straight to the payment gateway with
 * the public key only. The card goes encrypted to the gateway and never
 * through this project's backend. Nothing here is logged.
 */

export type GatewayErrorCode =
  'NETWORK_ERROR' | 'REJECTED' | 'UNAVAILABLE' | 'INVALID_RESPONSE'

export class GatewayError extends Error {
  constructor(readonly code: GatewayErrorCode) {
    super(`Payment gateway error: ${code}`)
    this.name = 'GatewayError'
  }
}

export interface CardToTokenize {
  number: string
  cvc: string
  expMonth: string
  expYear: string
  holder: string
}

export interface CardToken {
  token: string
  brand: CardBrand | null
  lastFour: string
}

async function gatewayRequest(
  path: string,
  init: RequestInit,
): Promise<Record<string, unknown>> {
  let response: Response
  try {
    response = await fetch(joinUrl(env.paymentApiUrl, path), init)
  } catch {
    throw new GatewayError('NETWORK_ERROR')
  }
  if (!response.ok) {
    throw new GatewayError(response.status >= 500 ? 'UNAVAILABLE' : 'REJECTED')
  }
  const body: unknown = await response.json().catch(() => null)
  const data = (body as { data?: unknown } | null)?.data
  if (typeof data !== 'object' || data === null) {
    throw new GatewayError('INVALID_RESPONSE')
  }
  return data as Record<string, unknown>
}

const publicKeyAuth = () => ({
  Authorization: `Bearer ${env.paymentPublicKey}`,
})

/**
 * The gateway's key to encrypt the card with. It comes from our backend
 * (`GET /card-encryption-key`): the gateway's own answer has no CORS
 * headers, so the browser cannot read it there.
 */
async function fetchEncryptionKey(): Promise<string> {
  let body: unknown
  try {
    body = await apiRequest('/card-encryption-key')
  } catch (error) {
    throw new GatewayError(
      error instanceof ApiError && error.code === 'NETWORK_ERROR'
        ? 'NETWORK_ERROR'
        : 'UNAVAILABLE',
    )
  }
  const publicKey = (body as { publicKey?: unknown } | null)?.publicKey
  if (typeof publicKey !== 'string') {
    throw new GatewayError('INVALID_RESPONSE')
  }
  return publicKey
}

/**
 * Exchanges the card for a single-use token. The card is encrypted (JWE)
 * with the gateway's tokenization key, as its docs recommend, and sent
 * straight to the gateway: it never goes through our backend.
 */
export async function tokenizeCard(card: CardToTokenize): Promise<CardToken> {
  const publicKey = await fetchEncryptionKey()

  let payload: string
  try {
    payload = await encryptJwe(
      JSON.stringify({
        number: card.number,
        cvc: card.cvc,
        exp_month: card.expMonth,
        exp_year: card.expYear,
        card_holder: card.holder,
      }),
      publicKey,
    )
  } catch {
    throw new GatewayError('INVALID_RESPONSE')
  }

  const data = await gatewayRequest('/tokens/cards', {
    method: 'POST',
    headers: { ...publicKeyAuth(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ payload }),
  })
  const { id, brand, last_four: lastFour } = data
  if (
    typeof id !== 'string' ||
    id === '' ||
    typeof lastFour !== 'string' ||
    !/^\d{4}$/.test(lastFour)
  ) {
    throw new GatewayError('INVALID_RESPONSE')
  }
  return {
    token: id,
    brand: brand === 'VISA' || brand === 'MASTERCARD' ? brand : null,
    lastFour,
  }
}

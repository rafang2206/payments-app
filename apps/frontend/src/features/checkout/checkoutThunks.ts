import type { AppDispatch, RootState } from '#/app/store'
import { cardTokenized } from '#/features/card/cardSlice'
import { GatewayError, tokenizeCard } from '#/features/card/paymentGatewayApi'
import { selectPaymentTerms } from '#/features/card/paymentTermsSlice'
import { detectBrand, digitsOnly, parseExpiry } from '#/shared/lib/card'
import type { CardBrand } from '#/shared/lib/card'
import { detailsSubmitted } from './checkoutSlice'
import { toCheckoutDetails } from './detailsForm'
import type { DetailsValues } from './detailsForm'

export const CARD_REJECTED_ERROR =
  'La pasarela no aceptó la tarjeta. Revisa los datos e inténtalo de nuevo.'
export const GATEWAY_OFFLINE_ERROR =
  'No pudimos conectar con la pasarela de pagos. Revisa tu conexión.'
export const GATEWAY_UNAVAILABLE_ERROR =
  'La pasarela de pagos no responde. Inténtalo en unos minutos.'
export const TERMS_MISSING_ERROR =
  'Acepta los términos de la pasarela para continuar.'

const messageFor = (error: unknown) => {
  if (error instanceof GatewayError && error.code === 'REJECTED') {
    return CARD_REJECTED_ERROR
  }
  if (error instanceof GatewayError && error.code === 'NETWORK_ERROR') {
    return GATEWAY_OFFLINE_ERROR
  }
  return GATEWAY_UNAVAILABLE_ERROR
}

/**
 * "Continuar": tokenizes the card at the gateway, then keeps the token (in
 * memory) and the customer and delivery, and moves to the summary. The card
 * data is only an argument here: it never enters the store. Resolves with
 * the message to show, or `null` when it went through.
 */
export function submitDetails(values: DetailsValues) {
  return async (
    dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<string | null> => {
    const { contracts } = selectPaymentTerms(getState())
    if (!contracts) {
      return TERMS_MISSING_ERROR
    }
    const number = digitsOnly(values.cardNumber)
    const expiry = parseExpiry(values.expiry)!

    try {
      const card = await tokenizeCard({
        number,
        cvc: values.cvc,
        expMonth: expiry.month,
        expYear: expiry.year,
        holder: values.holder.trim(),
      })
      dispatch(
        cardTokenized({
          token: card.token,
          // The form only accepts known brands.
          brand: (card.brand ?? detectBrand(number)) as CardBrand,
          lastFour: card.lastFour,
          installments: Number(values.installments),
          acceptanceToken: contracts.acceptance.token,
          personalDataAuthToken: contracts.personalData.token,
        }),
      )
      dispatch(detailsSubmitted(toCheckoutDetails(values)))
      return null
    } catch (error) {
      return messageFor(error)
    }
  }
}

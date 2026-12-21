import {
  digitsOnly,
  validateCardNumber,
  validateCvc,
  validateExpiry,
  validateHolder,
} from '#/shared/lib/card'
import type { Customer, Delivery } from './checkoutSlice'

/**
 * Everything the details form holds. The card fields live only here, in the
 * form's local state: they never reach the store or the storage.
 */
export interface DetailsValues {
  cardNumber: string
  expiry: string
  cvc: string
  holder: string
  installments: string
  fullName: string
  email: string
  phone: string
  address: string
  city: string
  region: string
  postalCode: string
}

export type DetailsField = keyof DetailsValues
export type DetailsErrors = Partial<Record<DetailsField, string>>

/** Installments the gateway accepts for a card payment. */
export const INSTALLMENTS = Array.from({ length: 36 }, (_, i) => i + 1)

/** The form's starting values: saved customer and delivery, never a card. */
export function initialDetails(
  customer: Customer | null,
  delivery: Delivery | null,
): DetailsValues {
  return {
    cardNumber: '',
    expiry: '',
    cvc: '',
    holder: '',
    installments: '1',
    fullName: customer?.fullName ?? '',
    email: customer?.email ?? '',
    phone: customer?.phone ?? '',
    address: delivery?.address ?? '',
    city: delivery?.city ?? '',
    region: delivery?.region ?? '',
    postalCode: delivery?.postalCode ?? '',
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// The backend's rule: digits, spaces and dashes, with an optional "+".
const PHONE = /^\+?[\d\s-]{7,20}$/

const required = (value: string, message: string, max: number) => {
  const text = value.trim()
  if (text === '') return message
  return text.length > max ? `Máximo ${max} caracteres.` : null
}

/** One rule per field; the limits match the backend's. */
const RULES: Record<DetailsField, (value: string, now: Date) => string | null> =
  {
    cardNumber: validateCardNumber,
    expiry: validateExpiry,
    cvc: validateCvc,
    holder: validateHolder,
    installments: (value) =>
      INSTALLMENTS.includes(Number(value)) ? null : 'Elige las cuotas.',
    fullName: (value) => required(value, 'Escribe tu nombre completo.', 120),
    email: (value) => {
      const email = value.trim()
      if (email === '') return 'Escribe tu email.'
      if (email.length > 254 || !EMAIL.test(email)) return 'Revisa el email.'
      return null
    },
    phone: (value) => {
      const phone = value.trim()
      if (phone === '') return 'Escribe tu teléfono.'
      return PHONE.test(phone) && digitsOnly(phone).length >= 7
        ? null
        : 'Revisa el teléfono: solo números, espacios o guiones.'
    },
    address: (value) =>
      required(value, 'Escribe la dirección de entrega.', 200),
    city: (value) => required(value, 'Escribe la ciudad.', 80),
    region: (value) => required(value, 'Escribe el departamento.', 80),
    postalCode: (value) =>
      value.trim().length > 12 ? 'Máximo 12 caracteres.' : null,
  }

/** The error of every invalid field; empty when the form can be sent. */
export function validateDetails(
  values: DetailsValues,
  now: Date,
): DetailsErrors {
  const errors: DetailsErrors = {}
  for (const field of Object.keys(RULES) as Array<DetailsField>) {
    const error = RULES[field](values[field], now)
    if (error) errors[field] = error
  }
  return errors
}

/** The customer and delivery to keep, trimmed; the card stays out. */
export function toCheckoutDetails(values: DetailsValues): {
  customer: Customer
  delivery: Delivery
} {
  return {
    customer: {
      fullName: values.fullName.trim(),
      email: values.email.trim().toLowerCase(),
      phone: values.phone.trim(),
    },
    delivery: {
      address: values.address.trim(),
      city: values.city.trim(),
      region: values.region.trim(),
      postalCode: values.postalCode.trim(),
    },
  }
}

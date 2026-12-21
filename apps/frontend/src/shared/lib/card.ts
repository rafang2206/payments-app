/** The card brands the store accepts. */
export type CardBrand = 'VISA' | 'MASTERCARD'

/** Keeps only the digits of a typed value. */
export const digitsOnly = (value: string) => value.replace(/\D/g, '')

/** VISA starts with 4; Mastercard with 51-55 or 2221-2720. */
export function detectBrand(number: string): CardBrand | null {
  const digits = digitsOnly(number)
  if (/^4/.test(digits)) return 'VISA'
  const two = Number(digits.slice(0, 2))
  const four = Number(digits.slice(0, 4))
  if ((two >= 51 && two <= 55) || (four >= 2221 && four <= 2720)) {
    return 'MASTERCARD'
  }
  return null
}

const LENGTHS: Record<CardBrand, Array<number>> = {
  VISA: [13, 16, 19],
  MASTERCARD: [16],
}

/** The longest number a card of this brand can have (19 if unknown). */
export const maxLength = (brand: CardBrand | null) =>
  brand ? Math.max(...LENGTHS[brand]) : 19

/** The Luhn checksum every card number must pass. */
export function passesLuhn(number: string): boolean {
  const digits = digitsOnly(number)
  if (digits.length === 0) return false
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    let digit = Number(digits[digits.length - 1 - i])
    if (i % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return sum % 10 === 0
}

/** `4242424242424242` → `4242 4242 4242 4242`, cut at the brand's length. */
export function formatCardNumber(value: string): string {
  const digits = digitsOnly(value)
  return digits
    .slice(0, maxLength(detectBrand(digits)))
    .replace(/(\d{4})(?=\d)/g, '$1 ')
}

/** `1228` → `12/28`, as the user types. */
export function formatExpiry(value: string): string {
  const digits = digitsOnly(value).slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits
}

/** `12/28` → `{ month: '12', year: '28' }`, or `null` if incomplete. */
export function parseExpiry(value: string) {
  const match = /^(\d{2})\/(\d{2})$/.exec(value.trim())
  return match ? { month: match[1], year: match[2] } : null
}

export function validateCardNumber(value: string): string | null {
  const digits = digitsOnly(value)
  if (digits.length === 0) return 'Escribe el número de la tarjeta.'
  const brand = detectBrand(digits)
  if (!brand) return 'Solo aceptamos tarjetas VISA o Mastercard.'
  if (!LENGTHS[brand].includes(digits.length) || !passesLuhn(digits)) {
    return 'Revisa el número: no es válido.'
  }
  return null
}

/** A card is valid until the last day of its expiry month. */
export function validateExpiry(value: string, now: Date): string | null {
  if (value.trim() === '') return 'Escribe el vencimiento.'
  const expiry = parseExpiry(value)
  const month = Number(expiry?.month)
  if (!expiry || month < 1 || month > 12) return 'Usa el formato MM/AA.'
  const year = 2000 + Number(expiry.year)
  const current = now.getFullYear() * 12 + now.getMonth()
  const expires = year * 12 + (month - 1)
  if (expires < current) return 'La tarjeta está vencida.'
  if (expires > current + 20 * 12) return 'Revisa el año de vencimiento.'
  return null
}

/** VISA and Mastercard use a 3-digit code. */
export function validateCvc(value: string): string | null {
  if (value === '') return 'Escribe el código de seguridad.'
  return /^\d{3}$/.test(value) ? null : 'Son los 3 dígitos del respaldo.'
}

/** As printed on the card: letters and spaces, at least 5 characters. */
export function validateHolder(value: string): string | null {
  const holder = value.trim()
  if (holder === '') return 'Escribe el nombre como aparece en la tarjeta.'
  if (!/^[\p{L}][\p{L} .'-]*$/u.test(holder)) return 'Usa solo letras.'
  if (holder.length < 5) return 'Escribe el nombre completo.'
  if (holder.length > 60) return 'Máximo 60 caracteres.'
  return null
}

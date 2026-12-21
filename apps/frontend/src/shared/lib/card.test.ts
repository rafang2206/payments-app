import {
  detectBrand,
  formatCardNumber,
  formatExpiry,
  maxLength,
  parseExpiry,
  passesLuhn,
  validateCardNumber,
  validateCvc,
  validateExpiry,
  validateHolder,
} from './card'

// Public test numbers of the card networks: they pass Luhn and charge nothing.
const VISA = '4242424242424242'
const MASTERCARD = '5555555555554444'
const MASTERCARD_2_SERIES = '2223003122003222'

describe('detectBrand', () => {
  it.each([
    [VISA, 'VISA'],
    ['4', 'VISA'],
    [MASTERCARD, 'MASTERCARD'],
    ['51', 'MASTERCARD'],
    [MASTERCARD_2_SERIES, 'MASTERCARD'],
    ['2720', 'MASTERCARD'],
    ['2221', 'MASTERCARD'],
    ['378282246310005', null],
    ['2721', null],
    ['50', null],
    ['', null],
  ])('%s is %s', (number, brand) => {
    expect(detectBrand(number)).toBe(brand)
  })
})

describe('passesLuhn', () => {
  it('accepts valid numbers, with or without spaces', () => {
    expect(passesLuhn(VISA)).toBe(true)
    expect(passesLuhn('5555 5555 5555 4444')).toBe(true)
    expect(passesLuhn(MASTERCARD_2_SERIES)).toBe(true)
  })

  it('rejects a mistyped digit and an empty value', () => {
    expect(passesLuhn('4242424242424241')).toBe(false)
    expect(passesLuhn('')).toBe(false)
  })
})

describe('formatCardNumber', () => {
  it('groups by 4 and drops what is not a digit', () => {
    expect(formatCardNumber('4242-4242 42a42')).toBe('4242 4242 4242')
  })

  it('cuts at the longest length of the brand', () => {
    expect(formatCardNumber(`${MASTERCARD}99`)).toBe('5555 5555 5555 4444')
    expect(formatCardNumber('4'.repeat(21))).toHaveLength(19 + 4)
    expect(maxLength(null)).toBe(19)
  })
})

describe('formatExpiry and parseExpiry', () => {
  it('adds the slash as the user types', () => {
    expect(formatExpiry('1')).toBe('1')
    expect(formatExpiry('12')).toBe('12')
    expect(formatExpiry('122')).toBe('12/2')
    expect(formatExpiry('12/289')).toBe('12/28')
  })

  it('splits month and year', () => {
    expect(parseExpiry(' 07/29 ')).toEqual({ month: '07', year: '29' })
    expect(parseExpiry('7/29')).toBeNull()
  })
})

describe('validateCardNumber', () => {
  it.each([
    [VISA, null],
    [formatCardNumber(MASTERCARD), null],
    ['4222222222222', null],
    ['', 'Escribe el número de la tarjeta.'],
    ['378282246310005', 'Solo aceptamos tarjetas VISA o Mastercard.'],
    ['4242424242424241', 'Revisa el número: no es válido.'],
    ['424242424242', 'Revisa el número: no es válido.'],
  ])('%j → %j', (number, error) => {
    expect(validateCardNumber(number)).toBe(error)
  })
})

describe('validateExpiry', () => {
  const now = new Date(2026, 11, 20) // December 2026

  it.each([
    ['12/26', null],
    ['01/27', null],
    ['12/46', null],
    ['', 'Escribe el vencimiento.'],
    ['1/27', 'Usa el formato MM/AA.'],
    ['13/27', 'Usa el formato MM/AA.'],
    ['00/27', 'Usa el formato MM/AA.'],
    ['11/26', 'La tarjeta está vencida.'],
    ['01/47', 'Revisa el año de vencimiento.'],
  ])('%j → %j', (expiry, error) => {
    expect(validateExpiry(expiry, now)).toBe(error)
  })
})

describe('validateCvc', () => {
  it.each([
    ['123', null],
    ['', 'Escribe el código de seguridad.'],
    ['12', 'Son los 3 dígitos del respaldo.'],
    ['1234', 'Son los 3 dígitos del respaldo.'],
  ])('%j → %j', (cvc, error) => {
    expect(validateCvc(cvc)).toBe(error)
  })
})

describe('validateHolder', () => {
  it.each([
    ['ANA MARÍA PÉREZ', null],
    ["  O'Neil Smith-Ruiz  ", null],
    ['', 'Escribe el nombre como aparece en la tarjeta.'],
    ['Ana 2', 'Usa solo letras.'],
    ['Ana', 'Escribe el nombre completo.'],
    ['A'.repeat(61), 'Máximo 60 caracteres.'],
  ])('%j → %j', (holder, error) => {
    expect(validateHolder(holder)).toBe(error)
  })
})

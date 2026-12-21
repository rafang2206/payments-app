import { aCustomer, aDelivery } from '../../../test/fixtures/state'
import {
  initialDetails,
  toCheckoutDetails,
  validateDetails,
} from './detailsForm'
import type { DetailsValues } from './detailsForm'

const now = new Date(2026, 11, 20)

const validDetails = (
  overrides: Partial<DetailsValues> = {},
): DetailsValues => ({
  cardNumber: '4242 4242 4242 4242',
  expiry: '12/28',
  cvc: '123',
  holder: 'ANA PEREZ',
  installments: '1',
  fullName: 'Ana Pérez',
  email: 'ana@example.test',
  phone: '300 123 4567',
  address: 'Calle 1 # 2-3',
  city: 'Medellín',
  region: 'Antioquia',
  postalCode: '',
  ...overrides,
})

describe('initialDetails', () => {
  it('starts empty, with one installment', () => {
    expect(initialDetails(null, null)).toMatchObject({
      cardNumber: '',
      fullName: '',
      address: '',
      installments: '1',
    })
  })

  it('fills in the saved customer and delivery, never a card', () => {
    const values = initialDetails(aCustomer(), aDelivery())

    expect(values).toMatchObject({ ...aCustomer(), ...aDelivery() })
    expect(values).toMatchObject({ cardNumber: '', cvc: '', holder: '' })
  })
})

describe('validateDetails', () => {
  it('has no errors for a complete form', () => {
    expect(validateDetails(validDetails(), now)).toEqual({})
  })

  it('reports every empty required field', () => {
    const empty = initialDetails(null, null)

    expect(Object.keys(validateDetails(empty, now)).sort()).toEqual(
      [
        'address',
        'cardNumber',
        'city',
        'cvc',
        'email',
        'expiry',
        'fullName',
        'holder',
        'phone',
        'region',
      ].sort(),
    )
  })

  it.each<
    [Partial<DetailsValues>, Partial<Record<keyof DetailsValues, string>>]
  >([
    [{ email: 'ana@' }, { email: 'Revisa el email.' }],
    [
      { phone: '30-12' },
      { phone: 'Revisa el teléfono: solo números, espacios o guiones.' },
    ],
    [
      { phone: '+-- -- -- --' },
      { phone: 'Revisa el teléfono: solo números, espacios o guiones.' },
    ],
    [{ installments: '37' }, { installments: 'Elige las cuotas.' }],
    [{ fullName: 'A'.repeat(121) }, { fullName: 'Máximo 120 caracteres.' }],
    [{ city: '   ' }, { city: 'Escribe la ciudad.' }],
    [{ postalCode: '1'.repeat(13) }, { postalCode: 'Máximo 12 caracteres.' }],
    [{ expiry: '11/26' }, { expiry: 'La tarjeta está vencida.' }],
  ])('rejects %j', (overrides, errors) => {
    expect(validateDetails(validDetails(overrides), now)).toEqual(errors)
  })

  it('accepts a phone with country code and a 36-installment plan', () => {
    expect(
      validateDetails(
        validDetails({ phone: '+57 300-123-4567', installments: '36' }),
        now,
      ),
    ).toEqual({})
  })
})

describe('toCheckoutDetails', () => {
  it('keeps only the trimmed customer and delivery', () => {
    const details = toCheckoutDetails(
      validDetails({
        fullName: '  Ana Pérez ',
        email: ' Ana@Example.TEST ',
        postalCode: ' 050001 ',
      }),
    )

    expect(details).toEqual({
      customer: {
        fullName: 'Ana Pérez',
        email: 'ana@example.test',
        phone: '300 123 4567',
      },
      delivery: {
        address: 'Calle 1 # 2-3',
        city: 'Medellín',
        region: 'Antioquia',
        postalCode: '050001',
      },
    })
    expect(JSON.stringify(details)).not.toMatch(/4242|ANA PEREZ/)
  })
})

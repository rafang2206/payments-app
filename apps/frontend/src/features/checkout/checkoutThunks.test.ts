import { makeStore } from '#/app/store'
import { GatewayError, tokenizeCard } from '#/features/card/paymentGatewayApi'
import { initialPaymentTermsState } from '#/features/card/paymentTermsSlice'
import { aContracts } from '../../../test/fixtures/gateway'
import { initialCheckoutState } from './checkoutSlice'
import {
  CARD_REJECTED_ERROR,
  GATEWAY_OFFLINE_ERROR,
  GATEWAY_UNAVAILABLE_ERROR,
  TERMS_MISSING_ERROR,
  submitDetails,
} from './checkoutThunks'
import type { DetailsValues } from './detailsForm'

jest.mock('#/features/card/paymentGatewayApi', () => ({
  ...jest.requireActual('#/features/card/paymentGatewayApi'),
  tokenizeCard: jest.fn(),
}))
const tokenize = jest.mocked(tokenizeCard)

const values: DetailsValues = {
  cardNumber: '4242 4242 4242 4242',
  expiry: '12/30',
  cvc: '123',
  holder: ' ANA PEREZ ',
  installments: '6',
  fullName: 'Ana Pérez',
  email: 'ana@example.test',
  phone: '3001234567',
  address: 'Calle 1 # 2-3',
  city: 'Medellín',
  region: 'Antioquia',
  postalCode: '',
}

const storeWithTerms = () =>
  makeStore({
    checkout: { ...initialCheckoutState, step: 'details', productId: 'prod-1' },
    paymentTerms: {
      ...initialPaymentTermsState,
      status: 'succeeded',
      contracts: aContracts(),
    },
  })

describe('submitDetails', () => {
  beforeEach(() => tokenize.mockReset())

  it('tokenizes the card, keeps the token in memory and goes to the summary', async () => {
    tokenize.mockResolvedValue({
      token: 'tok_test_1',
      brand: 'VISA',
      lastFour: '4242',
    })
    const store = storeWithTerms()

    await expect(store.dispatch(submitDetails(values))).resolves.toBeNull()

    expect(tokenize).toHaveBeenCalledWith({
      number: '4242424242424242',
      cvc: '123',
      expMonth: '12',
      expYear: '30',
      holder: 'ANA PEREZ',
    })
    const state = store.getState()
    expect(state.card).toEqual({
      token: 'tok_test_1',
      brand: 'VISA',
      lastFour: '4242',
      installments: 6,
      acceptanceToken: 'acceptance-token-fake',
      personalDataAuthToken: 'personal-data-token-fake',
    })
    expect(state.checkout.step).toBe('summary')
    expect(state.checkout.customer?.fullName).toBe('Ana Pérez')
    expect(JSON.stringify(state)).not.toMatch(/4242 4242|"123"|12\/30/)
  })

  it('falls back to the detected brand when the gateway gives none', async () => {
    tokenize.mockResolvedValue({ token: 't', brand: null, lastFour: '4444' })
    const store = storeWithTerms()

    await store.dispatch(
      submitDetails({ ...values, cardNumber: '5555 5555 5555 4444' }),
    )

    expect(store.getState().card.brand).toBe('MASTERCARD')
  })

  it('asks for the terms when they are not loaded', async () => {
    const store = makeStore()

    await expect(store.dispatch(submitDetails(values))).resolves.toBe(
      TERMS_MISSING_ERROR,
    )
    expect(tokenize).not.toHaveBeenCalled()
  })

  it.each([
    ['REJECTED', CARD_REJECTED_ERROR],
    ['NETWORK_ERROR', GATEWAY_OFFLINE_ERROR],
    ['UNAVAILABLE', GATEWAY_UNAVAILABLE_ERROR],
    ['INVALID_RESPONSE', GATEWAY_UNAVAILABLE_ERROR],
  ] as const)(
    'explains a %s failure and stays on the form',
    async (code, message) => {
      tokenize.mockRejectedValue(new GatewayError(code))
      const store = storeWithTerms()

      await expect(store.dispatch(submitDetails(values))).resolves.toBe(message)
      expect(store.getState().checkout.step).toBe('details')
      expect(store.getState().card.token).toBeNull()
    },
  )

  it('treats an unexpected failure as the gateway being unavailable', async () => {
    tokenize.mockRejectedValue(new Error('boom'))

    await expect(
      storeWithTerms().dispatch(submitDetails(values)),
    ).resolves.toBe(GATEWAY_UNAVAILABLE_ERROR)
  })
})

import { mockFetch } from '../../../test/fixtures/fetch'
import { decryptJwe, rsaKeyPair } from '../../../test/fixtures/gateway'
import { GatewayError, tokenizeCard } from './paymentGatewayApi'

const card = {
  number: '4242424242424242',
  cvc: '123',
  expMonth: '12',
  expYear: '30',
  holder: 'ANA PEREZ',
}

const tokenBody = (overrides = {}) => ({
  status: 'CREATED',
  data: {
    id: 'tok_test_123',
    brand: 'VISA',
    last_four: '4242',
    ...overrides,
  },
})

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise
  } catch (error) {
    expect(error).toBeInstanceOf(GatewayError)
    return (error as GatewayError).code
  }
  throw new Error('expected a failure')
}

describe('tokenizeCard', () => {
  it('encrypts the card with the tokenization key and returns the token', async () => {
    const { pem, privateKey } = await rsaKeyPair()
    const fetch = mockFetch(
      { body: { publicKey: pem } },
      { status: 201, body: tokenBody() },
    )

    await expect(tokenizeCard(card)).resolves.toEqual({
      token: 'tok_test_123',
      brand: 'VISA',
      lastFour: '4242',
    })

    const auth = { Authorization: 'Bearer pub_test_fakePublicKey' }
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      'http://localhost:3000/card-encryption-key',
      expect.anything(),
    )
    const [url, init] = fetch.mock.calls[1] as unknown as [string, RequestInit]
    expect(url).toBe('https://payments.example.test/v1/tokens/cards')
    expect(init).toMatchObject({
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
    })
    // Only the encrypted payload travels; the gateway can open it.
    const { payload } = JSON.parse(init.body as string) as { payload: string }
    expect(init.body).not.toContain('4242')
    const { plaintext } = await decryptJwe(payload, privateKey)
    expect(JSON.parse(plaintext)).toEqual({
      number: '4242424242424242',
      cvc: '123',
      exp_month: '12',
      exp_year: '30',
      card_holder: 'ANA PEREZ',
    })
  })

  it('leaves an unknown brand empty', async () => {
    const { pem } = await rsaKeyPair()
    mockFetch(
      { body: { publicKey: pem } },
      { body: tokenBody({ brand: 'AMEX' }) },
    )

    await expect(tokenizeCard(card)).resolves.toMatchObject({ brand: null })
  })

  it.each([
    [{ reject: true as const }, 'NETWORK_ERROR'],
    [
      {
        status: 502,
        body: {
          statusCode: 502,
          code: 'PAYMENT_GATEWAY_UNAVAILABLE',
          message: 'x',
        },
      },
      'UNAVAILABLE',
    ],
    [{ invalidJson: true as const }, 'UNAVAILABLE'],
    [{ body: null }, 'INVALID_RESPONSE'],
  ])('fails when the backend key request answers %j', async (answer, code) => {
    mockFetch(answer)

    await expect(codeOf(tokenizeCard(card))).resolves.toBe(code)
  })

  it.each([
    ['a missing key', [{ body: {} }]],
    ['a key that is not PEM', [{ body: { publicKey: 'nope' } }]],
  ])('fails on %s', async (_, answers) => {
    mockFetch(...answers)

    await expect(codeOf(tokenizeCard(card))).resolves.toBe('INVALID_RESPONSE')
  })

  it.each([
    [{ reject: true as const }, 'NETWORK_ERROR'],
    [{ status: 503, body: {} }, 'UNAVAILABLE'],
    [{ invalidJson: true as const }, 'INVALID_RESPONSE'],
    [{ body: { data: null } }, 'INVALID_RESPONSE'],
    [
      { status: 422, body: { error: { type: 'INPUT_VALIDATION_ERROR' } } },
      'REJECTED',
    ],
    [{ body: tokenBody({ id: '' }) }, 'INVALID_RESPONSE'],
    [{ body: tokenBody({ last_four: '42' }) }, 'INVALID_RESPONSE'],
  ])('fails when tokenizing answers %j', async (answer, code) => {
    const { pem } = await rsaKeyPair()
    mockFetch({ body: { publicKey: pem } }, answer)

    await expect(codeOf(tokenizeCard(card))).resolves.toBe(code)
  })
})

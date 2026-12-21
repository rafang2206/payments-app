import { ApiError } from '#/shared/lib/http'
import { mockFetch } from '../../../test/fixtures/fetch'
import {
  aCustomer,
  aDelivery,
  aTransactionBody,
} from '../../../test/fixtures/state'
import {
  createTransaction,
  fetchTransactionStatus,
  payTransaction,
  saveCustomer,
} from './transactionApi'

const API = 'http://localhost:3000'

const codeOf = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected a failure')
    },
    (error: unknown) => {
      expect(error).toBeInstanceOf(ApiError)
      return (error as ApiError).code
    },
  )

const callOf = (fetch: jest.Mock, call = 0) =>
  fetch.mock.calls[call] as unknown as [string, RequestInit]

const sentBody = (fetch: jest.Mock, call = 0) =>
  JSON.parse(callOf(fetch, call)[1].body as string) as Record<string, unknown>

describe('saveCustomer', () => {
  it('posts the customer and returns its id', async () => {
    const fetch = mockFetch({ status: 201, body: { id: 'cust-1' } })

    await expect(saveCustomer(aCustomer())).resolves.toBe('cust-1')
    expect(callOf(fetch)[0]).toBe(`${API}/customers`)
    expect(sentBody(fetch)).toEqual(aCustomer())
  })

  it('rejects an answer without an id', async () => {
    mockFetch({ body: {} })

    await expect(codeOf(saveCustomer(aCustomer()))).resolves.toBe(
      'INVALID_RESPONSE',
    )
  })
})

describe('createTransaction', () => {
  it('posts the purchase and keeps what the app needs', async () => {
    const fetch = mockFetch({ status: 201, body: aTransactionBody() })

    await expect(
      createTransaction({
        productId: 'prod-1',
        customerId: 'cust-1',
        quantity: 1,
        delivery: aDelivery(),
      }),
    ).resolves.toEqual({
      id: 'txn-1',
      reference: 'REF-0001',
      status: 'PENDING',
      statusMessage: null,
      amounts: {
        productInCents: 25_000_000,
        baseFeeInCents: 300_000,
        deliveryFeeInCents: 1_000_000,
        totalInCents: 26_300_000,
      },
      paymentSent: false,
    })
    expect(callOf(fetch)[0]).toBe(`${API}/transactions`)
    expect(sentBody(fetch)).toEqual({
      productId: 'prod-1',
      customerId: 'cust-1',
      quantity: 1,
      delivery: aDelivery(),
    })
  })

  it('leaves out an empty postal code', async () => {
    const fetch = mockFetch({ status: 201, body: aTransactionBody() })

    await createTransaction({
      productId: 'prod-1',
      customerId: 'cust-1',
      quantity: 1,
      delivery: aDelivery({ postalCode: '' }),
    })

    expect(sentBody(fetch).delivery).not.toHaveProperty('postalCode')
  })

  it.each([
    ['an unknown status', aTransactionBody({ status: 'LOST' })],
    ['missing amounts', aTransactionBody({ amounts: {} })],
    ['no id', aTransactionBody({ id: 1 })],
  ])('rejects %s', async (_, body) => {
    mockFetch({ body })

    await expect(
      codeOf(
        createTransaction({
          productId: 'prod-1',
          customerId: 'cust-1',
          quantity: 1,
          delivery: aDelivery(),
        }),
      ),
    ).resolves.toBe('INVALID_RESPONSE')
  })
})

describe('payTransaction', () => {
  it('sends the token once and returns the status', async () => {
    const fetch = mockFetch({
      body: { status: 'APPROVED', statusMessage: null, externalId: 'x' },
    })
    const payment = {
      cardToken: 'tok_test_1',
      installments: 3,
      acceptanceToken: 'a',
      personalDataAuthToken: 'b',
    }

    await expect(payTransaction('txn 1', payment)).resolves.toEqual({
      status: 'APPROVED',
      statusMessage: null,
      paymentSent: true,
    })
    expect(callOf(fetch)[0]).toBe(`${API}/transactions/txn%201/payment`)
    expect(sentBody(fetch)).toEqual(payment)
  })

  it('passes the API error through', async () => {
    mockFetch({
      status: 409,
      body: { statusCode: 409, code: 'RESERVATION_EXPIRED', message: 'x' },
    })

    await expect(
      codeOf(
        payTransaction('txn-1', {
          cardToken: 't',
          installments: 1,
          acceptanceToken: 'a',
          personalDataAuthToken: 'b',
        }),
      ),
    ).resolves.toBe('RESERVATION_EXPIRED')
  })
})

describe('fetchTransactionStatus', () => {
  it('reads the status and its message', async () => {
    const fetch = mockFetch({
      body: aTransactionBody({
        status: 'DECLINED',
        statusMessage: 'Fondos insuficientes',
        paymentSent: true,
      }),
    })

    await expect(fetchTransactionStatus('txn-1')).resolves.toEqual({
      status: 'DECLINED',
      statusMessage: 'Fondos insuficientes',
      paymentSent: true,
    })
    expect(callOf(fetch)[0]).toBe(`${API}/transactions/txn-1`)
  })

  it('tells a payment that never reached the gateway', async () => {
    mockFetch({ body: aTransactionBody() })

    await expect(fetchTransactionStatus('txn-1')).resolves.toMatchObject({
      status: 'PENDING',
      paymentSent: false,
    })
  })

  it('counts the payment as sent when the API does not say', async () => {
    mockFetch({ body: { status: 'PENDING' } })

    await expect(fetchTransactionStatus('txn-1')).resolves.toMatchObject({
      paymentSent: true,
    })
  })

  it('rejects an unknown status', async () => {
    mockFetch({ body: { status: 'LOST' } })

    await expect(codeOf(fetchTransactionStatus('txn-1'))).resolves.toBe(
      'INVALID_RESPONSE',
    )
  })
})

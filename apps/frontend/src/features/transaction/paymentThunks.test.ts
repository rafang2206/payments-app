import { makeStore } from '#/app/store'
import { initialCheckoutState } from '#/features/checkout/checkoutSlice'
import { mockFetch } from '../../../test/fixtures/fetch'
import {
  aCustomer,
  aDelivery,
  aTokenizedCard,
  aTransaction,
  aTransactionBody,
} from '../../../test/fixtures/state'
import {
  PAY_CARD_REJECTED_ERROR,
  PAY_ERROR,
  PAY_EXPIRED_ERROR,
  PAY_MISSING_DATA_ERROR,
  PAY_NOT_SENT_ERROR,
  PAY_OFFLINE_ERROR,
  PAY_OUT_OF_STOCK_ERROR,
  payPurchase,
  resumePayment,
} from './paymentThunks'

const wait = jest.fn(() => Promise.resolve())
const fast = { wait, intervalMs: 10, attempts: 3 }

const customer = { status: 201, body: { id: 'cust-1' } }
const created = { status: 201, body: aTransactionBody() }
const paid = (status: string, statusMessage: string | null = null) => ({
  body: { transactionId: 'txn-1', status, statusMessage, externalId: 'x' },
})
const read = (status: string, statusMessage: string | null = null) => ({
  body: aTransactionBody({ status, statusMessage, paymentSent: true }),
})
const unsent = { body: aTransactionBody() }
const apiError = (status: number, code: string) => ({
  status,
  body: { statusCode: status, code, message: 'x' },
})

const readyToPay = () =>
  makeStore({
    checkout: {
      ...initialCheckoutState,
      step: 'summary',
      productId: 'prod-1',
      quantity: 1,
      customer: aCustomer(),
      delivery: aDelivery(),
    },
    card: aTokenizedCard(),
  })

const urls = (fetch: jest.Mock) =>
  fetch.mock.calls.map(
    ([url, init]) =>
      `${(init as RequestInit | undefined)?.method ?? 'GET'} ${String(url).replace('http://localhost:3000', '')}`,
  )

beforeEach(() => wait.mockClear())

describe('payPurchase', () => {
  it('saves the customer, opens the purchase, pays once and shows the result', async () => {
    const fetch = mockFetch(customer, created, paid('APPROVED'))
    const store = readyToPay()

    await store.dispatch(payPurchase(fast))

    expect(urls(fetch)).toEqual([
      'POST /customers',
      'POST /transactions',
      'POST /transactions/txn-1/payment',
    ])
    const state = store.getState()
    expect(state.transaction.current).toMatchObject({
      id: 'txn-1',
      status: 'APPROVED',
      paymentSent: true,
    })
    expect(state.checkout.step).toBe('result')
    expect(state.payment.status).toBe('idle')
    // The token was used once and dropped; what the summary shows stays.
    expect(state.card).toMatchObject({
      token: null,
      acceptanceToken: null,
      lastFour: '4242',
    })
    expect(
      JSON.parse(
        (fetch.mock.calls[2] as unknown as [string, RequestInit])[1]
          .body as string,
      ),
    ).toEqual({
      cardToken: 'tok_test_1',
      installments: 3,
      acceptanceToken: 'acceptance-token-fake',
      personalDataAuthToken: 'personal-data-token-fake',
    })
  })

  it('follows a PENDING payment until it is final', async () => {
    const fetch = mockFetch(
      customer,
      created,
      paid('PENDING'),
      read('PENDING'),
      { reject: true },
      read('DECLINED', 'Fondos insuficientes'),
    )
    const store = readyToPay()

    await store.dispatch(payPurchase({ ...fast, attempts: 5 }))

    expect(fetch).toHaveBeenCalledTimes(6)
    expect(wait).toHaveBeenCalledWith(10)
    expect(store.getState().transaction.current).toMatchObject({
      status: 'DECLINED',
      statusMessage: 'Fondos insuficientes',
    })
    expect(store.getState().checkout.step).toBe('result')
  })

  it('stalls after the last read of a payment still PENDING', async () => {
    mockFetch(
      customer,
      created,
      paid('PENDING'),
      read('PENDING'),
      read('PENDING'),
    )
    const store = readyToPay()

    await store.dispatch(payPurchase({ ...fast, attempts: 2 }))

    expect(store.getState().payment.status).toBe('stalled')
    expect(store.getState().checkout.step).toBe('summary')
  })

  it.each([
    ['NETWORK_ERROR', { reject: true as const }],
    ['a gateway timeout', apiError(502, 'PAYMENT_GATEWAY_TIMEOUT')],
    [
      'an already processed payment',
      apiError(409, 'TRANSACTION_ALREADY_PROCESSED'),
    ],
  ])(
    'reads the status instead of paying again after %s',
    async (_, failure) => {
      const fetch = mockFetch(customer, created, failure, read('APPROVED'))
      const store = readyToPay()

      await store.dispatch(payPurchase(fast))

      expect(urls(fetch).at(-1)).toBe('GET /transactions/txn-1')
      expect(store.getState().transaction.current?.status).toBe('APPROVED')
      expect(store.getState().card.token).toBeNull()
    },
  )

  it('asks for the card again when the gateway refuses the token', async () => {
    mockFetch(customer, created, apiError(502, 'PAYMENT_GATEWAY_REJECTED'))
    const store = readyToPay()

    await store.dispatch(payPurchase(fast))

    const state = store.getState()
    expect(state.payment).toEqual({
      status: 'failed',
      error: PAY_CARD_REJECTED_ERROR,
    })
    expect(state.checkout.step).toBe('details')
    // The same purchase, with its reservation, is paid with the next card.
    expect(state.transaction.current).toMatchObject({
      id: 'txn-1',
      paymentSent: false,
    })
    expect(state.card.token).toBeNull()
  })

  it.each([
    [
      'RESERVATION_EXPIRED',
      apiError(409, 'RESERVATION_EXPIRED'),
      PAY_EXPIRED_ERROR,
    ],
    [
      'TRANSACTION_NOT_FOUND',
      apiError(404, 'TRANSACTION_NOT_FOUND'),
      PAY_ERROR,
    ],
  ])(
    'drops the purchase after %s, keeping the card for a new one',
    async (_, failure, message) => {
      mockFetch(customer, created, failure)
      const store = readyToPay()

      await store.dispatch(payPurchase(fast))

      expect(store.getState().payment).toEqual({
        status: 'failed',
        error: message,
      })
      expect(store.getState().transaction.current).toBeNull()
      expect(store.getState().card.token).toBe('tok_test_1')
    },
  )

  it('keeps the purchase and the card after a rejected request', async () => {
    mockFetch(customer, created, apiError(400, 'INVALID_REQUEST'))
    const store = readyToPay()

    await store.dispatch(payPurchase(fast))

    expect(store.getState().payment.error).toBe(PAY_ERROR)
    expect(store.getState().transaction.current).toMatchObject({
      id: 'txn-1',
      paymentSent: false,
    })
    expect(store.getState().card.token).toBe('tok_test_1')
  })

  it('marks the payment as sent before the request leaves', async () => {
    const store = readyToPay()
    let sentWhenRequested: boolean | undefined
    mockFetch(customer, created, paid('APPROVED'))
    const fetch = global.fetch as jest.Mock
    const answer = fetch.getMockImplementation()!
    fetch.mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/payment')) {
        sentWhenRequested = store.getState().transaction.current?.paymentSent
      }
      return answer(url, init)
    })

    await store.dispatch(payPurchase(fast))

    expect(sentWhenRequested).toBe(true)
  })

  it('pays an unpaid purchase again instead of opening another', async () => {
    const fetch = mockFetch(paid('APPROVED'))
    const store = makeStore({
      ...readyToPay().getState(),
      transaction: { current: aTransaction() },
    })

    await store.dispatch(payPurchase(fast))

    expect(urls(fetch)).toEqual(['POST /transactions/txn-1/payment'])
    expect(store.getState().transaction.current?.status).toBe('APPROVED')
  })

  it.each([
    ['what is bought changed', { current: aTransaction({ purchaseKey: 'x' }) }],
    [
      'it was already paid',
      { current: aTransaction({ status: 'DECLINED', paymentSent: true }) },
    ],
  ])('opens a new purchase when %s', async (_, transaction) => {
    const fetch = mockFetch(
      customer,
      { status: 201, body: aTransactionBody({ id: 'txn-2' }) },
      paid('APPROVED'),
    )
    const store = makeStore({ ...readyToPay().getState(), transaction })

    await store.dispatch(payPurchase(fast))

    expect(urls(fetch)).toEqual([
      'POST /customers',
      'POST /transactions',
      'POST /transactions/txn-2/payment',
    ])
    expect(store.getState().transaction.current?.id).toBe('txn-2')
  })

  it('asks for the card again when a payment never reached the gateway', async () => {
    mockFetch(customer, created, { reject: true }, unsent)
    const store = readyToPay()

    await store.dispatch(payPurchase(fast))

    const state = store.getState()
    expect(state.payment.error).toBe(PAY_NOT_SENT_ERROR)
    expect(state.checkout.step).toBe('details')
    expect(state.transaction.current).toMatchObject({
      id: 'txn-1',
      status: 'PENDING',
      paymentSent: false,
    })
  })

  it.each([
    [
      'there are not enough units',
      apiError(409, 'INSUFFICIENT_STOCK'),
      PAY_OUT_OF_STOCK_ERROR,
    ],
    ['it is offline', { reject: true as const }, PAY_OFFLINE_ERROR],
    ['the server fails', apiError(500, 'INTERNAL_ERROR'), PAY_ERROR],
  ])('charges nothing when %s before paying', async (_, failure, message) => {
    const fetch = mockFetch(customer, failure)
    const store = readyToPay()

    await store.dispatch(payPurchase(fast))

    expect(fetch).toHaveBeenCalledTimes(2)
    expect(store.getState().payment).toEqual({
      status: 'failed',
      error: message,
    })
    expect(store.getState().card.token).toBe('tok_test_1')
  })

  it('needs a tokenized card and the checkout data', async () => {
    const fetch = mockFetch()
    const store = makeStore()

    await store.dispatch(payPurchase(fast))

    expect(fetch).not.toHaveBeenCalled()
    expect(store.getState().payment.error).toBe(PAY_MISSING_DATA_ERROR)
  })

  it('never pays twice while a payment runs', async () => {
    const fetch = mockFetch()
    const store = makeStore({ payment: { status: 'processing', error: null } })

    await store.dispatch(payPurchase(fast))

    expect(fetch).not.toHaveBeenCalled()
  })

  it('only reads the status of a payment already sent', async () => {
    const fetch = mockFetch(read('APPROVED'))
    const store = makeStore({
      transaction: { current: aTransaction({ paymentSent: true }) },
    })

    await store.dispatch(payPurchase(fast))

    expect(urls(fetch)).toEqual(['GET /transactions/txn-1'])
    expect(store.getState().transaction.current?.status).toBe('APPROVED')
  })
})

describe('resumePayment', () => {
  it('sends a payment interrupted by a refresh back to the card form', async () => {
    mockFetch(unsent)
    const store = makeStore({
      checkout: {
        ...initialCheckoutState,
        step: 'summary',
        productId: 'prod-1',
      },
      transaction: { current: aTransaction({ paymentSent: true }) },
    })

    await store.dispatch(resumePayment(fast))

    expect(store.getState().checkout.step).toBe('details')
    expect(store.getState().payment.error).toBe(PAY_NOT_SENT_ERROR)
    expect(store.getState().transaction.current?.paymentSent).toBe(false)
  })

  it('follows a payment sent before a refresh', async () => {
    mockFetch(read('APPROVED'))
    const store = makeStore({
      transaction: { current: aTransaction({ paymentSent: true }) },
    })

    await store.dispatch(resumePayment(fast))

    expect(store.getState().transaction.current?.status).toBe('APPROVED')
    expect(store.getState().checkout.step).toBe('result')
  })

  it.each([
    ['there is no transaction', {}],
    [
      'the payment was never sent',
      { transaction: { current: aTransaction() } },
    ],
    [
      'a read is already running',
      {
        transaction: { current: aTransaction({ paymentSent: true }) },
        payment: { status: 'processing' as const, error: null },
      },
    ],
  ])('does nothing when %s', async (_, state) => {
    const fetch = mockFetch()
    const store = makeStore(state)

    await store.dispatch(resumePayment(fast))

    expect(fetch).not.toHaveBeenCalled()
  })
})

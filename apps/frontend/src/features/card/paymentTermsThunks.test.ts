import { makeStore } from '#/app/store'
import { mockFetch } from '../../../test/fixtures/fetch'
import { aContracts, paymentTermsBody } from '../../../test/fixtures/gateway'
import { checkoutReset } from '#/features/checkout/checkoutSlice'
import { cardTokenSpent } from './cardSlice'
import { initialPaymentTermsState } from './paymentTermsSlice'
import { PAYMENT_TERMS_ERROR, loadPaymentTerms } from './paymentTermsThunks'

describe('loadPaymentTerms', () => {
  it('keeps the contracts, and loads them once', async () => {
    const fetch = mockFetch({ body: paymentTermsBody() })
    const store = makeStore()

    await store.dispatch(loadPaymentTerms())
    await store.dispatch(loadPaymentTerms())

    expect(store.getState().paymentTerms).toEqual({
      status: 'succeeded',
      contracts: aContracts(),
      error: null,
    })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('keeps a message when the gateway fails, and can retry', async () => {
    mockFetch({ reject: true }, { body: paymentTermsBody() })
    const store = makeStore()

    await store.dispatch(loadPaymentTerms())
    expect(store.getState().paymentTerms).toMatchObject({
      status: 'failed',
      error: PAYMENT_TERMS_ERROR,
    })

    await store.dispatch(loadPaymentTerms())
    expect(store.getState().paymentTerms.status).toBe('succeeded')
  })

  it('does not start a second load while one runs', async () => {
    const fetch = mockFetch({ body: paymentTermsBody() })
    const store = makeStore({
      paymentTerms: { ...initialPaymentTermsState, status: 'loading' },
    })

    await store.dispatch(loadPaymentTerms())

    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    ['a payment used them', cardTokenSpent()],
    ['the flow ends', checkoutReset()],
  ])('asks for new contracts after %s', async (_, action) => {
    const fetch = mockFetch(
      { body: paymentTermsBody() },
      { body: paymentTermsBody() },
    )
    const store = makeStore()
    await store.dispatch(loadPaymentTerms())

    store.dispatch(action)
    expect(store.getState().paymentTerms).toEqual(initialPaymentTermsState)

    await store.dispatch(loadPaymentTerms())
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(store.getState().paymentTerms.status).toBe('succeeded')
  })
})

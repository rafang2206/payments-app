import { ApiError } from '#/shared/lib/http'
import { mockFetch } from '../../../test/fixtures/fetch'
import { aContracts, paymentTermsBody } from '../../../test/fixtures/gateway'
import { fetchAcceptanceContracts } from './paymentTermsApi'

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

describe('fetchAcceptanceContracts', () => {
  it('reads both contracts from the backend', async () => {
    const fetch = mockFetch({ body: paymentTermsBody() })

    await expect(fetchAcceptanceContracts()).resolves.toEqual(aContracts())
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:3000/payment-terms',
      expect.anything(),
    )
  })

  it.each([
    ['an empty body', null],
    [
      'a contract without a token',
      { ...paymentTermsBody(), endUserPolicy: {} },
    ],
    [
      'a link that is not HTTPS',
      {
        ...paymentTermsBody(),
        personalDataAuth: { token: 't', permalink: 'javascript:alert(1)' },
      },
    ],
  ])('rejects %s', async (_, body) => {
    mockFetch({ body })

    await expect(codeOf(fetchAcceptanceContracts())).resolves.toBe(
      'INVALID_RESPONSE',
    )
  })

  it('passes the API error through', async () => {
    mockFetch({
      status: 502,
      body: {
        statusCode: 502,
        code: 'PAYMENT_GATEWAY_UNAVAILABLE',
        message: 'An external service is not available',
      },
    })

    await expect(codeOf(fetchAcceptanceContracts())).resolves.toBe(
      'PAYMENT_GATEWAY_UNAVAILABLE',
    )
  })
})

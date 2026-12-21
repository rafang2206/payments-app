import { mockFetch } from '../../../test/fixtures/fetch'
import { env } from '#/shared/config'
import { ApiError, apiRequest, apiUrl } from './http'

const failureOf = async (promise: Promise<unknown>) => {
  try {
    await promise
  } catch (error) {
    return error as ApiError
  }
  throw new Error('expected a failure')
}

describe('apiUrl', () => {
  const base = env.apiUrl

  afterEach(() => {
    ;(env as { apiUrl: string }).apiUrl = base
  })

  it('keeps the path of the base URL', () => {
    ;(env as { apiUrl: string }).apiUrl = 'https://shop.test/api/'

    expect(apiUrl('/products')).toBe('https://shop.test/api/products')
    expect(apiUrl('products/1')).toBe('https://shop.test/api/products/1')
  })
})

describe('apiRequest', () => {
  it('calls the API base URL and returns the JSON body', async () => {
    const fetch = mockFetch({ body: [{ id: 1 }] })

    await expect(
      apiRequest('/products', { headers: { 'X-Test': '1' } }),
    ).resolves.toEqual([{ id: 1 }])
    expect(fetch).toHaveBeenCalledWith('http://localhost:3000/products', {
      headers: { Accept: 'application/json', 'X-Test': '1' },
    })
  })

  it('turns an error answer into an ApiError with the API code', async () => {
    mockFetch({
      status: 404,
      body: { statusCode: 404, code: 'PRODUCT_NOT_FOUND', message: 'Nope' },
    })

    const error = await failureOf(apiRequest('/products/x'))

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      code: 'PRODUCT_NOT_FOUND',
      message: 'Nope',
      status: 404,
      name: 'ApiError',
    })
  })

  it.each([
    [
      'an error answer without a code',
      { status: 502, body: 'Bad gateway' },
      'HTTP_ERROR',
      502,
    ],
    ['an unreachable API', { reject: true as const }, 'NETWORK_ERROR', null],
    [
      'an unreadable body',
      { status: 200, invalidJson: true as const },
      'INVALID_RESPONSE',
      200,
    ],
  ])('fails with %s', async (_, answer, code, status) => {
    mockFetch(answer)

    await expect(failureOf(apiRequest('/products'))).resolves.toMatchObject({
      code,
      status,
    })
  })
})

import { testEnv } from '../../../test/fixtures/env'
import { InvalidEnvError, parseEnv } from './env'

const problemsFor = (overrides: Record<string, string | undefined>) => {
  try {
    parseEnv({ ...testEnv, ...overrides })
  } catch (error) {
    if (error instanceof InvalidEnvError) return error.problems
    throw error
  }
  throw new Error('expected parseEnv to fail')
}

describe('parseEnv', () => {
  it('maps a valid environment to AppEnv', () => {
    expect(parseEnv(testEnv)).toEqual({
      apiUrl: 'http://localhost:3000',
      paymentApiUrl: 'https://payments.example.test/v1',
      paymentPublicKey: 'pub_test_fakePublicKey',
    })
  })

  it('trims values and drops trailing slashes from URLs', () => {
    expect(
      parseEnv({
        VITE_API_URL: ' https://api.example.test/ ',
        VITE_PAYMENT_API_URL: 'https://payments.example.test/v1//',
        VITE_PAYMENT_PUBLIC_KEY: ' pub_test_key ',
      }),
    ).toEqual({
      apiUrl: 'https://api.example.test',
      paymentApiUrl: 'https://payments.example.test/v1',
      paymentPublicKey: 'pub_test_key',
    })
  })

  it('ignores unrelated variables such as the ones Vite adds', () => {
    expect(() =>
      parseEnv({ ...testEnv, MODE: 'test', DEV: false, PROD: true }),
    ).not.toThrow()
  })

  it.each(['VITE_API_URL', 'VITE_PAYMENT_API_URL', 'VITE_PAYMENT_PUBLIC_KEY'])(
    'requires %s',
    (name) => {
      expect(problemsFor({ [name]: undefined })).toEqual([
        `${name} is required`,
      ])
      expect(problemsFor({ [name]: '   ' })).toEqual([`${name} is required`])
    },
  )

  it('reports every problem at once', () => {
    expect(() => parseEnv({})).toThrow(
      'Invalid environment:\n- VITE_API_URL is required\n- VITE_PAYMENT_API_URL is required\n- VITE_PAYMENT_PUBLIC_KEY is required',
    )
  })

  it('rejects a malformed URL', () => {
    expect(problemsFor({ VITE_API_URL: 'not a url' })).toEqual([
      'VITE_API_URL must be a valid URL',
    ])
  })

  it('rejects an API URL with a non-HTTP protocol', () => {
    expect(problemsFor({ VITE_API_URL: 'ftp://api.example.test' })).toEqual([
      'VITE_API_URL must use http: or https:',
    ])
  })

  it('requires HTTPS for the payment gateway', () => {
    expect(
      problemsFor({ VITE_PAYMENT_API_URL: 'http://payments.example.test' }),
    ).toEqual(['VITE_PAYMENT_API_URL must use https:'])
  })

  it('rejects a key that is not a public key', () => {
    expect(problemsFor({ VITE_PAYMENT_PUBLIC_KEY: 'prv_test_secret' })).toEqual(
      ['VITE_PAYMENT_PUBLIC_KEY must start with "pub_"'],
    )
  })

  it('rejects a production public key', () => {
    expect(problemsFor({ VITE_PAYMENT_PUBLIC_KEY: 'pub_prod_key' })).toEqual([
      'VITE_PAYMENT_PUBLIC_KEY production keys are not allowed; use the sandbox key',
    ])
  })

  it('exposes a named error', () => {
    expect(new InvalidEnvError(['x']).name).toBe('InvalidEnvError')
  })
})

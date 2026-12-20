import { testEnv } from '../../../test/fixtures/env'

describe('env', () => {
  afterEach(() => {
    jest.resetModules()
    Object.assign(process.env, testEnv)
  })

  it('exposes the validated build-time environment', async () => {
    const { env } = await import('./index')

    expect(env).toEqual({
      apiUrl: testEnv.VITE_API_URL,
      paymentApiUrl: testEnv.VITE_PAYMENT_API_URL,
      paymentPublicKey: testEnv.VITE_PAYMENT_PUBLIC_KEY,
    })
  })

  it('fails as soon as it is imported if the environment is invalid', async () => {
    delete process.env.VITE_PAYMENT_PUBLIC_KEY

    await expect(import('./index')).rejects.toThrow(
      'VITE_PAYMENT_PUBLIC_KEY is required',
    )
  })
})

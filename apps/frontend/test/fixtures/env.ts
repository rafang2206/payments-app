/**
 * A complete, valid frontend environment for tests. Every value is fake: the
 * key does not exist at the payment gateway.
 */
export const testEnv = {
  VITE_API_URL: 'http://localhost:3000',
  VITE_PAYMENT_API_URL: 'https://payments.example.test/v1',
  VITE_PAYMENT_PUBLIC_KEY: 'pub_test_fakePublicKey',
} as const satisfies Record<string, string>

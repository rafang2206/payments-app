/**
 * A complete, valid environment for tests. Every value is fake: none of these
 * keys or secrets exist at the payment gateway.
 */
export const validEnv = {
  NODE_ENV: 'test',
  PORT: '3000',
  DATABASE_URL: 'postgresql://payments:payments@localhost:5432/payments_test',
  PAYMENT_API_URL: 'https://payments.example.test/v1',
  PAYMENT_PUBLIC_KEY: 'pub_test_fakePublicKey',
  PAYMENT_PRIVATE_KEY: 'prv_test_fakePrivateKey',
  PAYMENT_INTEGRITY_SECRET: 'test_integrity_fakeSecret',
  PAYMENT_EVENTS_SECRET: 'test_events_fakeSecret',
  PAYMENT_TIMEOUT_MS: '10000',
  BASE_FEE_IN_CENTS: '300000',
  DELIVERY_FEE_IN_CENTS: '1000000',
  RESERVATION_TTL_MINUTES: '15',
  CORS_ORIGINS: 'http://localhost:5173',
  TRUST_PROXY_HOPS: '0',
  // Tests send many requests from one address; the security e2e turns it on.
  RATE_LIMIT_ENABLED: 'false',
} as const satisfies Record<string, string>;

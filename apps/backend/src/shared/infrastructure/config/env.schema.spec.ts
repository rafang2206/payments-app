import { validEnv } from '../../../../test/fixtures/env';
import { envSchema } from './env.schema';

const parse = (overrides: Record<string, string | undefined> = {}) =>
  envSchema.safeParse({ ...validEnv, ...overrides });

const issuePaths = (overrides: Record<string, string | undefined>) => {
  const result = parse(overrides);
  if (result.success) throw new Error('expected validation to fail');
  return result.error.issues.map((issue) => issue.path.join('.'));
};

describe('envSchema', () => {
  it('accepts a complete environment and coerces numbers', () => {
    const result = parse();

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      NODE_ENV: 'test',
      PORT: 3000,
      BASE_FEE_IN_CENTS: 300000,
      DELIVERY_FEE_IN_CENTS: 1000000,
      RESERVATION_TTL_MINUTES: 15,
      CORS_ORIGINS: ['http://localhost:5173'],
    });
  });

  it('applies defaults for optional variables', () => {
    const result = parse({
      NODE_ENV: undefined,
      PORT: undefined,
      RESERVATION_TTL_MINUTES: undefined,
      CORS_ORIGINS: undefined,
      TRUST_PROXY_HOPS: undefined,
      RATE_LIMIT_ENABLED: undefined,
    });

    expect(result.data).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      RESERVATION_TTL_MINUTES: 15,
      CORS_ORIGINS: ['http://localhost:5173'],
      TRUST_PROXY_HOPS: 0,
      RATE_LIMIT_ENABLED: true,
    });
  });

  it('parses the proxy hops and the rate-limit switch', () => {
    expect(
      parse({ TRUST_PROXY_HOPS: '1', RATE_LIMIT_ENABLED: 'false' }).data,
    ).toMatchObject({ TRUST_PROXY_HOPS: 1, RATE_LIMIT_ENABLED: false });
    expect(
      issuePaths({ TRUST_PROXY_HOPS: '-1', RATE_LIMIT_ENABLED: 'yes' }),
    ).toEqual(['TRUST_PROXY_HOPS', 'RATE_LIMIT_ENABLED']);
  });

  it.each([
    'DATABASE_URL',
    'PAYMENT_API_URL',
    'PAYMENT_PUBLIC_KEY',
    'PAYMENT_PRIVATE_KEY',
    'PAYMENT_INTEGRITY_SECRET',
    'PAYMENT_EVENTS_SECRET',
    'BASE_FEE_IN_CENTS',
    'DELIVERY_FEE_IN_CENTS',
  ])('requires %s', (key) => {
    expect(issuePaths({ [key]: undefined })).toContain(key);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(issuePaths({ NODE_ENV: 'staging' })).toContain('NODE_ENV');
  });

  it.each(['0', '70000', 'abc'])('rejects PORT=%s', (port) => {
    expect(issuePaths({ PORT: port })).toContain('PORT');
  });

  it('only accepts a PostgreSQL DATABASE_URL', () => {
    expect(
      issuePaths({ DATABASE_URL: 'mysql://user:pass@localhost/db' }),
    ).toContain('DATABASE_URL');
  });

  it('only accepts an HTTPS PAYMENT_API_URL', () => {
    expect(
      issuePaths({ PAYMENT_API_URL: 'http://payments.example.test/v1' }),
    ).toContain('PAYMENT_API_URL');
  });

  it.each([
    ['PAYMENT_PUBLIC_KEY', 'prv_test_wrongPrefix'],
    ['PAYMENT_PRIVATE_KEY', 'pub_test_wrongPrefix'],
  ])('rejects %s with the wrong prefix', (key, value) => {
    expect(issuePaths({ [key]: value })).toContain(key);
  });

  it.each([
    ['PAYMENT_PUBLIC_KEY', 'pub_prod_realKey'],
    ['PAYMENT_PRIVATE_KEY', 'prv_prod_realKey'],
    ['PAYMENT_INTEGRITY_SECRET', 'prod_integrity_realSecret'],
    ['PAYMENT_EVENTS_SECRET', 'prod_events_realSecret'],
  ])('rejects a production value in %s', (key, value) => {
    expect(issuePaths({ [key]: value })).toContain(key);
  });

  it('rejects an empty secret', () => {
    expect(issuePaths({ PAYMENT_INTEGRITY_SECRET: '   ' })).toContain(
      'PAYMENT_INTEGRITY_SECRET',
    );
  });

  it.each(['-1', '10.5'])('rejects a fee of %s', (fee) => {
    expect(issuePaths({ BASE_FEE_IN_CENTS: fee })).toContain(
      'BASE_FEE_IN_CENTS',
    );
  });

  it('rejects a non-positive RESERVATION_TTL_MINUTES', () => {
    expect(issuePaths({ RESERVATION_TTL_MINUTES: '0' })).toContain(
      'RESERVATION_TTL_MINUTES',
    );
  });

  it('parses a comma-separated CORS_ORIGINS list', () => {
    const result = parse({
      CORS_ORIGINS: ' https://shop.example.test , http://localhost:5173,',
    });

    expect(result.data?.CORS_ORIGINS).toEqual([
      'https://shop.example.test',
      'http://localhost:5173',
    ]);
  });

  it.each(['', 'not-a-url'])('rejects CORS_ORIGINS=%j', (origins) => {
    expect(issuePaths({ CORS_ORIGINS: origins })[0]).toMatch(/^CORS_ORIGINS/);
  });
});

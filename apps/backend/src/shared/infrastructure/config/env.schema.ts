import { z } from 'zod';

/**
 * Only sandbox keys are accepted: a production key contains `_prod_`, and
 * the app must never be able to move real money.
 */
const sandboxKey = (prefix: string) =>
  z
    .string()
    .trim()
    .startsWith(prefix, { message: `must start with "${prefix}"` })
    .refine((key) => !key.includes('_prod_'), {
      message: 'production keys are not allowed; use the sandbox keys',
    });

const sandboxSecret = z
  .string()
  .trim()
  .min(1)
  .refine((secret) => !secret.includes('prod_'), {
    message: 'production secrets are not allowed; use the sandbox secrets',
  });

const amountInCents = z.coerce.number().int().nonnegative();

/** Comma-separated list of allowed origins, e.g. `http://a.com,https://b.com`. */
const originList = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  )
  .pipe(z.array(z.url()).min(1));

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),

  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),

  PAYMENT_API_URL: z.url({ protocol: /^https$/ }),
  PAYMENT_PUBLIC_KEY: sandboxKey('pub_'),
  PAYMENT_PRIVATE_KEY: sandboxKey('prv_'),
  PAYMENT_INTEGRITY_SECRET: sandboxSecret,
  PAYMENT_EVENTS_SECRET: sandboxSecret,
  PAYMENT_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(60000)
    .default(10000),

  BASE_FEE_IN_CENTS: amountInCents,
  DELIVERY_FEE_IN_CENTS: amountInCents,
  RESERVATION_TTL_MINUTES: z.coerce.number().int().positive().default(15),

  CORS_ORIGINS: originList.default(['http://localhost:5173']),
  // Behind a load balancer the client's IP comes in X-Forwarded-For; trust
  // only that many proxies, or the rate limit counts the proxy's IP.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  RATE_LIMIT_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
});

export type Env = z.infer<typeof envSchema>;

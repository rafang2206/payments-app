import { ConfigService } from '@nestjs/config';
import { validEnv } from '../../../../test/fixtures/env';
import { AppConfig } from './app-config.service';
import { type Env, envSchema } from './env.schema';

const buildConfig = (overrides: Record<string, string> = {}) => {
  const env = envSchema.parse({ ...validEnv, ...overrides });
  return new AppConfig(new ConfigService<Env, true>(env));
};

describe('AppConfig', () => {
  it('exposes the app settings', () => {
    const config = buildConfig();

    expect(config.nodeEnv).toBe('test');
    expect(config.isProduction).toBe(false);
    expect(config.port).toBe(3000);
    expect(config.databaseUrl).toBe(validEnv.DATABASE_URL);
    expect(config.reservationTtlMinutes).toBe(15);
    expect(config.corsOrigins).toEqual(['http://localhost:5173']);
    expect(config.trustProxyHops).toBe(0);
    expect(config.rateLimitEnabled).toBe(false);
  });

  it('detects production', () => {
    expect(buildConfig({ NODE_ENV: 'production' }).isProduction).toBe(true);
  });

  it('groups the payment gateway settings', () => {
    expect(buildConfig().paymentGateway).toEqual({
      apiUrl: validEnv.PAYMENT_API_URL,
      publicKey: validEnv.PAYMENT_PUBLIC_KEY,
      privateKey: validEnv.PAYMENT_PRIVATE_KEY,
      integritySecret: validEnv.PAYMENT_INTEGRITY_SECRET,
      eventsSecret: validEnv.PAYMENT_EVENTS_SECRET,
      timeoutMs: 10000,
    });
  });

  it('exposes the fees as numbers in cents', () => {
    expect(buildConfig().fees).toEqual({
      baseFeeInCents: 300000,
      deliveryFeeInCents: 1000000,
    });
  });
});

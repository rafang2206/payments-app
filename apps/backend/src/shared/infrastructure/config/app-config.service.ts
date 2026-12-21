import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env.schema';

export interface PaymentGatewayConfig {
  apiUrl: string;
  publicKey: string;
  privateKey: string;
  integritySecret: string;
  eventsSecret: string;
  /** Longest wait for one call to the gateway before giving up. */
  timeoutMs: number;
}

export interface FeesConfig {
  baseFeeInCents: number;
  deliveryFeeInCents: number;
}

/**
 * Typed, grouped access to the validated environment. Inject this instead of
 * `ConfigService` so callers never deal with raw keys or strings.
 */
@Injectable()
export class AppConfig {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get nodeEnv(): Env['NODE_ENV'] {
    return this.config.get('NODE_ENV', { infer: true });
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  get port(): number {
    return this.config.get('PORT', { infer: true });
  }

  get databaseUrl(): string {
    return this.config.get('DATABASE_URL', { infer: true });
  }

  get paymentGateway(): PaymentGatewayConfig {
    return {
      apiUrl: this.config.get('PAYMENT_API_URL', { infer: true }),
      publicKey: this.config.get('PAYMENT_PUBLIC_KEY', { infer: true }),
      privateKey: this.config.get('PAYMENT_PRIVATE_KEY', { infer: true }),
      integritySecret: this.config.get('PAYMENT_INTEGRITY_SECRET', {
        infer: true,
      }),
      eventsSecret: this.config.get('PAYMENT_EVENTS_SECRET', { infer: true }),
      timeoutMs: this.config.get('PAYMENT_TIMEOUT_MS', { infer: true }),
    };
  }

  get fees(): FeesConfig {
    return {
      baseFeeInCents: this.config.get('BASE_FEE_IN_CENTS', { infer: true }),
      deliveryFeeInCents: this.config.get('DELIVERY_FEE_IN_CENTS', {
        infer: true,
      }),
    };
  }

  get reservationTtlMinutes(): number {
    return this.config.get('RESERVATION_TTL_MINUTES', { infer: true });
  }

  get trustProxyHops(): number {
    return this.config.get('TRUST_PROXY_HOPS', { infer: true });
  }

  get rateLimitEnabled(): boolean {
    return this.config.get('RATE_LIMIT_ENABLED', { infer: true });
  }

  get corsOrigins(): string[] {
    return this.config.get('CORS_ORIGINS', { infer: true });
  }
}

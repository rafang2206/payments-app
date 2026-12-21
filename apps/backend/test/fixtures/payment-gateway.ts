import { AppConfig } from '../../src/shared/infrastructure/config/app-config.service';
import { validEnv } from './env';

/** `AppConfig` with the fake gateway keys of `test/fixtures/env.ts`. */
export const gatewayConfig = {
  paymentGateway: {
    apiUrl: `${validEnv.PAYMENT_API_URL}/`,
    publicKey: validEnv.PAYMENT_PUBLIC_KEY,
    privateKey: validEnv.PAYMENT_PRIVATE_KEY,
    integritySecret: validEnv.PAYMENT_INTEGRITY_SECRET,
    eventsSecret: validEnv.PAYMENT_EVENTS_SECRET,
    timeoutMs: 5000,
  },
} as AppConfig;

export const jsonResponse = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

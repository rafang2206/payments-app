import { ValidationError } from '../../../shared/domain/domain-error';
import { Result } from '../../../shared/domain/result';
import { GatewayTransaction } from './payment-gateway.port';

/** Injection token of the `PaymentEventVerifier` port. */
export const PAYMENT_EVENT_VERIFIER = Symbol('PaymentEventVerifier');

/** An event the gateway sent, once its signature was verified. */
export type PaymentEvent =
  | {
      type: 'transaction.updated';
      transaction: GatewayTransaction & { amountInCents: number };
    }
  /** Any other event: acknowledged and ignored. */
  | { type: 'ignored'; name: string };

/**
 * Checks that an event really comes from the gateway (its checksum, made
 * with the events secret) and reads it. Fails with `INVALID_EVENT` for a
 * malformed body and `INVALID_EVENT_SIGNATURE` for a wrong checksum.
 */
export interface PaymentEventVerifier {
  verify(
    body: unknown,
    headerChecksum: string | undefined,
  ): Result<PaymentEvent, ValidationError>;
}

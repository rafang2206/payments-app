import { ConflictError } from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { StockReservationStatus } from '../../products/domain/stock-reservation';
import { PendingPurchase } from './checkout';
import { TransactionStatus } from './transaction';
import {
  reservationExpired,
  transactionAlreadyProcessed,
} from './transaction.errors';

/** Injection token of the `PaymentPolling` settings. */
export const PAYMENT_POLLING = Symbol('PaymentPolling');

/** How long the payment request waits for the gateway's final status. */
export interface PaymentPolling {
  /** Status reads after the payment is created. */
  attempts: number;
  /** Wait before each read. */
  intervalMs: number;
}

/**
 * What the buyer sends to pay. The card token lives only in memory: it is
 * forwarded once to the gateway and never stored or logged.
 */
export interface PaymentDetails {
  cardToken: string;
  installments: number;
  acceptanceToken: string;
  personalDataAuthToken: string;
}

/** The payment as the gateway last reported it. */
export interface PaymentOutcome {
  purchase: PendingPurchase;
  externalId: string;
  status: TransactionStatus;
  statusMessage: string | null;
}

/**
 * A purchase can be paid once: while it is `PENDING`, before it was sent to
 * the gateway, and while its units are still reserved.
 */
export function ensurePayable(
  purchase: PendingPurchase,
  now: Date,
): Result<PendingPurchase, ConflictError> {
  const { transaction, reservation } = purchase;
  if (!transaction.isPending || transaction.wasSentToGateway) {
    return fail(transactionAlreadyProcessed(transaction.id));
  }
  if (
    reservation.status !== StockReservationStatus.Active ||
    reservation.isExpiredAt(now)
  ) {
    return fail(reservationExpired(transaction.id));
  }
  return ok(purchase);
}

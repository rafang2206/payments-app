import { UnexpectedError } from '../../../shared/domain/domain-error';
import { Result } from '../../../shared/domain/result';
import { PendingPurchase } from './checkout';

/** Injection token of the `TransactionRepository` port. */
export const TRANSACTION_REPOSITORY = Symbol('TransactionRepository');

export interface TransactionRepository {
  /**
   * In one database transaction: reserves the quantity only if that many
   * units are available (`stock - reservedStock`), and stores the
   * transaction, the reservation and the delivery. `false` means there were
   * not enough units, and nothing was stored. The `stock` never changes here.
   */
  createPendingWithReservation(
    purchase: PendingPurchase,
  ): Promise<Result<boolean, UnexpectedError>>;

  /** A transaction with its reservation and delivery, or `null`. */
  findPurchase(
    id: string,
  ): Promise<Result<PendingPurchase | null, UnexpectedError>>;

  /**
   * Marks the payment as requested, in one statement, only if the
   * transaction is `PENDING`, was never sent and its reservation is `ACTIVE`
   * and not expired at `now`. `false` means another request claimed it first
   * or the reservation ended: the gateway must not be called.
   */
  claimForPayment(
    id: string,
    now: Date,
  ): Promise<Result<boolean, UnexpectedError>>;

  /**
   * Undoes the claim when the gateway refused the request and created
   * nothing, so the buyer can try again while the units are reserved.
   */
  releasePaymentClaim(id: string): Promise<Result<void, UnexpectedError>>;

  /** Stores the gateway's id, once. */
  recordExternalId(
    id: string,
    externalId: string,
  ): Promise<Result<void, UnexpectedError>>;
}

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
}

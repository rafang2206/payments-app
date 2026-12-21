import { DomainError } from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { PendingPurchase } from '../domain/checkout';
import { isFinalStatus, settlementFor } from '../domain/settlement';
import { TransactionStatus } from '../domain/transaction';
import { transactionNotFound } from '../domain/transaction.errors';
import { TransactionRepository } from '../domain/transaction.repository';

export interface FinalizeTransactionCommand {
  transactionId: string;
  /** The status the gateway reported. */
  status: TransactionStatus;
  statusMessage: string | null;
}

/**
 * Applies the gateway's final status to a purchase: an approved payment
 * sells the reserved units and assigns the delivery; any other final status
 * releases them and cancels it. Idempotent: a purchase that is no longer
 * `PENDING` is left as it is, and a `PENDING` status changes nothing.
 * Returns the purchase as stored afterwards.
 */
export class FinalizeTransactionUseCase {
  constructor(private readonly transactions: TransactionRepository) {}

  async execute(
    command: FinalizeTransactionCommand,
  ): Promise<Result<PendingPurchase, DomainError>> {
    const { transactionId, status, statusMessage } = command;
    const applied: Result<void, DomainError> = isFinalStatus(status)
      ? (
          await this.transactions.finalize(
            transactionId,
            settlementFor(status),
            statusMessage,
          )
        ).flatMap((outcome) =>
          outcome === 'not-found'
            ? fail(transactionNotFound(transactionId))
            : ok(undefined),
        )
      : ok(undefined);

    return applied.flatMapAsync(async () => {
      const found = await this.transactions.findPurchase(transactionId);
      return found.flatMap((purchase) =>
        purchase ? ok(purchase) : fail(transactionNotFound(transactionId)),
      );
    });
  }
}

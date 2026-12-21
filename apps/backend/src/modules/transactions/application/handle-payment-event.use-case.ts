import { DomainError } from '../../../shared/domain/domain-error';
import { ok, Result } from '../../../shared/domain/result';
import { PaymentEvent } from '../../payment-gateway/domain/payment-event';
import { TransactionRepository } from '../domain/transaction.repository';
import { FinalizeTransactionUseCase } from './finalize-transaction.use-case';

/**
 * What happened to a verified event:
 * - `applied`: its status was applied to our transaction;
 * - `ignored`: not a transaction event;
 * - `unknown-reference`: not one of our transactions (the sandbox account
 *   may be shared);
 * - `amount-mismatch`: the amount is not the one we computed, so the status
 *   is not trusted.
 */
export type PaymentEventOutcome =
  'applied' | 'ignored' | 'unknown-reference' | 'amount-mismatch';

/**
 * Applies a verified gateway event to its transaction, found by reference.
 * It stores the gateway's id when it was missing, which resolves a payment
 * whose creation timed out, and finalizes with B11, so a repeated event
 * changes nothing.
 */
export class HandlePaymentEventUseCase {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly finalizeTransaction: FinalizeTransactionUseCase,
  ) {}

  async execute(
    event: PaymentEvent,
  ): Promise<Result<PaymentEventOutcome, DomainError>> {
    if (event.type === 'ignored') {
      return ok('ignored');
    }
    const reported = event.transaction;
    const found = await this.transactions.findByReference(reported.reference);

    return found.flatMapAsync(
      async (
        transaction,
      ): Promise<Result<PaymentEventOutcome, DomainError>> => {
        if (!transaction) {
          return ok('unknown-reference');
        }
        if (transaction.totalInCents !== reported.amountInCents) {
          return ok('amount-mismatch');
        }
        const recorded = await this.transactions.recordExternalId(
          transaction.id,
          reported.id,
        );
        return recorded.flatMapAsync(async () => {
          const finalized = await this.finalizeTransaction.execute({
            transactionId: transaction.id,
            status: reported.status,
            statusMessage: reported.statusMessage,
          });
          return finalized.map((): PaymentEventOutcome => 'applied');
        });
      },
    );
  }
}

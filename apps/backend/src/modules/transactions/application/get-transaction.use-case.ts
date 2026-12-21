import { Clock } from '../../../shared/domain/clock';
import { DomainError } from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { PaymentGatewayPort } from '../../payment-gateway/domain/payment-gateway.port';
import { PendingPurchase } from '../domain/checkout';
import { transactionNotFound } from '../domain/transaction.errors';
import { TransactionRepository } from '../domain/transaction.repository';
import { ExpireReservationsUseCase } from './expire-reservations.use-case';
import { FinalizeTransactionUseCase } from './finalize-transaction.use-case';

/**
 * A purchase with its latest status, so the frontend can resume the flow
 * after a reload. While it is `PENDING` it is brought up to date first:
 * - sent to the gateway: the gateway's status is read and, if final,
 *   applied. If the gateway cannot be read, the stored purchase is returned
 *   and the next read tries again;
 * - never sent and its reservation expired: it is expired (`ERROR`, units
 *   released).
 */
export class GetTransactionUseCase {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly gateway: PaymentGatewayPort,
    private readonly clock: Clock,
    private readonly finalizeTransaction: FinalizeTransactionUseCase,
    private readonly expireReservations: ExpireReservationsUseCase,
  ) {}

  async execute(id: string): Promise<Result<PendingPurchase, DomainError>> {
    const found = await this.read(id);
    return found.flatMapAsync((purchase) => this.sync(purchase));
  }

  private async read(
    id: string,
  ): Promise<Result<PendingPurchase, DomainError>> {
    const found = await this.transactions.findPurchase(id);
    return found.flatMap((purchase) =>
      purchase ? ok(purchase) : fail(transactionNotFound(id)),
    );
  }

  private async sync(
    purchase: PendingPurchase,
  ): Promise<Result<PendingPurchase, DomainError>> {
    const { transaction, reservation } = purchase;
    if (!transaction.isPending) {
      return ok(purchase);
    }

    if (transaction.externalId !== null) {
      const read = await this.gateway.findTransaction(transaction.externalId);
      return read.ok
        ? this.finalizeTransaction.execute({
            transactionId: transaction.id,
            status: read.value.status,
            statusMessage: read.value.statusMessage,
          })
        : ok(purchase);
    }

    if (
      !transaction.wasSentToGateway &&
      reservation.isExpiredAt(this.clock.now())
    ) {
      const expired = await this.expireReservations.expire(transaction.id);
      return expired.flatMapAsync(() => this.read(transaction.id));
    }

    return ok(purchase);
  }
}

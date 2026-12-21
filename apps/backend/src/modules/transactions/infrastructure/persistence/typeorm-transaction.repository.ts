import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { UnexpectedError } from '../../../../shared/domain/domain-error';
import { fromPromise, Result } from '../../../../shared/domain/result';
import { DeliveryStatus } from '../../../deliveries/domain/delivery';
import { StockReservationStatus } from '../../../products/domain/stock-reservation';
import { DeliveryMapper } from '../../../deliveries/infrastructure/persistence/delivery.mapper';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity';
import { StockReservationMapper } from '../../../products/infrastructure/persistence/stock-reservation.mapper';
import { StockReservationOrmEntity } from '../../../products/infrastructure/persistence/stock-reservation.orm-entity';
import { PendingPurchase } from '../../domain/checkout';
import { Transaction, TransactionStatus } from '../../domain/transaction';
import { Settlement } from '../../domain/settlement';
import {
  FinalizeOptions,
  FinalizeOutcome,
  TransactionRepository,
} from '../../domain/transaction.repository';
import { TransactionMapper } from './transaction.mapper';
import { TransactionOrmEntity } from './transaction.orm-entity';

// The cause is already logged, without parameters, by RedactedTypeOrmLogger.
const storageFailure = () => new UnexpectedError();

@Injectable()
export class TypeOrmTransactionRepository implements TransactionRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async createPendingWithReservation({
    transaction,
    reservation,
    delivery,
  }: PendingPurchase): Promise<Result<boolean, UnexpectedError>> {
    return fromPromise(
      this.dataSource.transaction(async (manager) => {
        // The availability check travels with the UPDATE: PostgreSQL locks the
        // row and re-evaluates the condition, so concurrent purchases can
        // never reserve more units than `stock - reserved_stock`.
        const reserved = await manager
          .createQueryBuilder()
          .update(ProductOrmEntity)
          .set({ reservedStock: () => 'reserved_stock + :quantity' })
          .where('id = :productId')
          .andWhere('stock - reserved_stock >= :quantity')
          .setParameters({
            productId: transaction.productId,
            quantity: reservation.quantity,
          })
          .execute();
        if (reserved.affected !== 1) {
          return false;
        }

        await manager.insert(
          TransactionOrmEntity,
          TransactionMapper.toPersistence(transaction),
        );
        await manager.insert(
          StockReservationOrmEntity,
          StockReservationMapper.toPersistence(reservation),
        );
        await manager.insert(
          DeliveryOrmEntity,
          DeliveryMapper.toPersistence(delivery),
        );
        return true;
      }),
      storageFailure,
    );
  }

  async findByReference(
    reference: string,
  ): Promise<Result<Transaction | null, UnexpectedError>> {
    const found = await fromPromise(
      this.dataSource.manager.findOneBy(TransactionOrmEntity, { reference }),
      storageFailure,
    );
    return found.map((row) => (row ? TransactionMapper.toDomain(row) : null));
  }

  async findPurchase(
    id: string,
  ): Promise<Result<PendingPurchase | null, UnexpectedError>> {
    const { manager } = this.dataSource;
    return fromPromise(
      Promise.all([
        manager.findOneBy(TransactionOrmEntity, { id }),
        manager.findOneBy(StockReservationOrmEntity, { transactionId: id }),
        manager.findOneBy(DeliveryOrmEntity, { transactionId: id }),
      ]).then(([transaction, reservation, delivery]) => {
        if (!transaction) {
          return null;
        }
        if (!reservation || !delivery) {
          // B9 stores the three rows together, so this is a broken purchase.
          throw new Error(`Purchase ${id} is incomplete`);
        }
        return {
          transaction: TransactionMapper.toDomain(transaction),
          reservation: StockReservationMapper.toDomain(reservation),
          delivery: DeliveryMapper.toDomain(delivery),
        };
      }),
      storageFailure,
    );
  }

  async claimForPayment(
    id: string,
    now: Date,
  ): Promise<Result<boolean, UnexpectedError>> {
    // Every condition travels with the UPDATE, so two concurrent payment
    // requests can never both get the claim.
    const claimed = await fromPromise(
      this.dataSource
        .createQueryBuilder()
        .update(TransactionOrmEntity)
        .set({ paymentRequestedAt: now })
        .where('id = :id')
        .andWhere('status = :pending')
        .andWhere('payment_requested_at IS NULL')
        .andWhere('external_id IS NULL')
        .andWhere(
          `EXISTS (SELECT 1 FROM stock_reservations r
             WHERE r.transaction_id = transactions.id
               AND r.status = :active
               AND r.expires_at > :now)`,
        )
        .setParameters({
          id,
          now,
          pending: TransactionStatus.Pending,
          active: StockReservationStatus.Active,
        })
        .execute(),
      storageFailure,
    );
    return claimed.map((result) => result.affected === 1);
  }

  async releasePaymentClaim(
    id: string,
  ): Promise<Result<void, UnexpectedError>> {
    const released = await fromPromise(
      this.dataSource
        .createQueryBuilder()
        .update(TransactionOrmEntity)
        .set({ paymentRequestedAt: null })
        .where('id = :id', { id })
        .andWhere('external_id IS NULL')
        .execute(),
      storageFailure,
    );
    return released.map(() => undefined);
  }

  async recordExternalId(
    id: string,
    externalId: string,
  ): Promise<Result<void, UnexpectedError>> {
    const recorded = await fromPromise(
      this.dataSource
        .createQueryBuilder()
        .update(TransactionOrmEntity)
        .set({ externalId })
        .where('id = :id', { id })
        .andWhere('external_id IS NULL')
        .execute(),
      storageFailure,
    );
    return recorded.map(() => undefined);
  }

  async finalize(
    id: string,
    settlement: Settlement,
    statusMessage: string | null,
    options: FinalizeOptions = {},
  ): Promise<Result<FinalizeOutcome, UnexpectedError>> {
    return fromPromise(
      this.dataSource.transaction(async (manager) => {
        // The row lock makes concurrent finalizations of one transaction run
        // one after the other; the second one sees a final status and stops.
        const row = await manager.findOne(TransactionOrmEntity, {
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!row) {
          return 'not-found';
        }
        if (row.status !== TransactionStatus.Pending) {
          return 'already-final';
        }
        if (
          options.onlyIfUnsent &&
          (row.paymentRequestedAt !== null || row.externalId !== null)
        ) {
          return 'skipped';
        }

        await manager.update(
          TransactionOrmEntity,
          { id },
          { status: settlement.status, statusMessage },
        );
        await this.settleStock(manager, row, settlement);
        await manager.update(
          DeliveryOrmEntity,
          { transactionId: id, status: DeliveryStatus.Pending },
          { status: settlement.delivery },
        );
        return 'finalized';
      }),
      storageFailure,
    );
  }

  /**
   * Moves the reservation out of `ACTIVE` and, only if that happened here,
   * gives back or sells its units: an inactive reservation was already
   * settled and its units must not move twice.
   */
  private async settleStock(
    manager: EntityManager,
    transaction: TransactionOrmEntity,
    settlement: Settlement,
  ): Promise<void> {
    const reservation = await manager.update(
      StockReservationOrmEntity,
      {
        transactionId: transaction.id,
        status: StockReservationStatus.Active,
      },
      { status: settlement.reservation },
    );
    if (reservation.affected !== 1) {
      return;
    }

    await manager
      .createQueryBuilder()
      .update(ProductOrmEntity)
      .set({
        reservedStock: () => 'reserved_stock - :quantity',
        ...(settlement.reducesStock && { stock: () => 'stock - :quantity' }),
      })
      .where('id = :productId')
      .setParameters({
        productId: transaction.productId,
        quantity: transaction.quantity,
      })
      .execute();
  }

  async findExpiredUnsent(
    now: Date,
    limit: number,
  ): Promise<Result<string[], UnexpectedError>> {
    const found = await fromPromise(
      this.dataSource.query<{ id: string }[]>(
        `SELECT t.id
           FROM transactions t
           JOIN stock_reservations r ON r.transaction_id = t.id
          WHERE t.status = $1
            AND t.payment_requested_at IS NULL
            AND t.external_id IS NULL
            AND r.status = $2
            AND r.expires_at <= $3
          ORDER BY r.expires_at
          LIMIT $4`,
        [TransactionStatus.Pending, StockReservationStatus.Active, now, limit],
      ),
      storageFailure,
    );
    return found.map((rows) => rows.map(({ id }) => id));
  }
}

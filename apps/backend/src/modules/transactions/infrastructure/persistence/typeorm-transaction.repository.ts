import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { UnexpectedError } from '../../../../shared/domain/domain-error';
import { fromPromise, Result } from '../../../../shared/domain/result';
import { DeliveryMapper } from '../../../deliveries/infrastructure/persistence/delivery.mapper';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity';
import { StockReservationMapper } from '../../../products/infrastructure/persistence/stock-reservation.mapper';
import { StockReservationOrmEntity } from '../../../products/infrastructure/persistence/stock-reservation.orm-entity';
import { PendingPurchase } from '../../domain/checkout';
import { TransactionRepository } from '../../domain/transaction.repository';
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
}

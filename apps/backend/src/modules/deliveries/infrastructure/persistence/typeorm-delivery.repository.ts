import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UnexpectedError } from '../../../../shared/domain/domain-error';
import { fromPromise, Result } from '../../../../shared/domain/result';
import { TransactionStatus } from '../../../transactions/domain/transaction';
import { Delivery, DeliveryStatus } from '../../domain/delivery';
import { DeliveryRepository } from '../../domain/delivery.repository';
import { DeliveryMapper } from './delivery.mapper';
import { DeliveryOrmEntity } from './delivery.orm-entity';

// The cause is already logged, without parameters, by RedactedTypeOrmLogger.
const storageFailure = () => new UnexpectedError();

@Injectable()
export class TypeOrmDeliveryRepository implements DeliveryRepository {
  constructor(
    @InjectRepository(DeliveryOrmEntity)
    private readonly rows: Repository<DeliveryOrmEntity>,
  ) {}

  async findById(
    id: string,
  ): Promise<Result<Delivery | null, UnexpectedError>> {
    const found = await fromPromise(
      this.rows.findOneBy({ id }),
      storageFailure,
    );
    return found.map((row) => (row ? DeliveryMapper.toDomain(row) : null));
  }

  async updateAddressIfPending(
    delivery: Delivery,
  ): Promise<Result<boolean, UnexpectedError>> {
    // The conditions travel with the UPDATE, so a payment that is finalised
    // between the read and this write wins and the edit is refused.
    const updated = await fromPromise(
      this.rows
        .createQueryBuilder()
        .update(DeliveryOrmEntity)
        .set({
          address: delivery.address,
          city: delivery.city,
          region: delivery.region,
          postalCode: delivery.postalCode,
          updatedAt: delivery.updatedAt,
        })
        .where('id = :id', { id: delivery.id })
        .andWhere('status = :pending', { pending: DeliveryStatus.Pending })
        .andWhere(
          'transaction_id IN (SELECT id FROM transactions WHERE status = :pendingTransaction)',
          { pendingTransaction: TransactionStatus.Pending },
        )
        .execute(),
      storageFailure,
    );
    return updated.map((result) => result.affected === 1);
  }
}

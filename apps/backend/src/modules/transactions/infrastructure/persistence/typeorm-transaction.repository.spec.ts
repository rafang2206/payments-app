import { DataSource, EntityManager } from 'typeorm';
import {
  deliveryProps,
  stockReservationProps,
  transactionProps,
} from '../../../../../test/fixtures/entities';
import { UnexpectedError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { Delivery } from '../../../deliveries/domain/delivery';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity';
import { StockReservation } from '../../../products/domain/stock-reservation';
import { StockReservationOrmEntity } from '../../../products/infrastructure/persistence/stock-reservation.orm-entity';
import { Transaction } from '../../domain/transaction';
import { TransactionOrmEntity } from './transaction.orm-entity';
import { TypeOrmTransactionRepository } from './typeorm-transaction.repository';

const purchase = {
  transaction: Transaction.restore(transactionProps()),
  reservation: StockReservation.restore(stockReservationProps()),
  delivery: Delivery.restore(deliveryProps()),
};

const setup = (affected: number) => {
  const builder = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    setParameters: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({ affected }),
  };
  const manager = {
    createQueryBuilder: jest.fn(() => builder),
    insert: jest.fn().mockResolvedValue({}),
  };
  const dataSource = {
    transaction: jest.fn((work: (m: EntityManager) => Promise<unknown>) =>
      work(manager as unknown as EntityManager),
    ),
  };
  const repository = new TypeOrmTransactionRepository(
    dataSource as unknown as DataSource,
  );
  return { builder, manager, dataSource, repository };
};

describe('TypeOrmTransactionRepository', () => {
  it('reserves only available units and stores the purchase in one transaction', async () => {
    const { builder, manager, dataSource, repository } = setup(1);

    await expect(
      repository.createPendingWithReservation(purchase),
    ).resolves.toEqual(ok(true));

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    const [[set]] = builder.set.mock.calls as [
      [{ reservedStock: () => string }],
    ];
    expect(set.reservedStock()).toBe('reserved_stock + :quantity');
    expect(builder.andWhere).toHaveBeenCalledWith(
      'stock - reserved_stock >= :quantity',
    );
    expect(builder.setParameters).toHaveBeenCalledWith({
      productId: purchase.transaction.productId,
      quantity: purchase.reservation.quantity,
    });
    expect(manager.insert.mock.calls.map(([entity]) => entity)).toEqual([
      TransactionOrmEntity,
      StockReservationOrmEntity,
      DeliveryOrmEntity,
    ]);
  });

  it('stores nothing and reports false when the units are not available', async () => {
    const { manager, repository } = setup(0);

    await expect(
      repository.createPendingWithReservation(purchase),
    ).resolves.toEqual(ok(false));
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('turns a database failure into an UnexpectedError', async () => {
    const { manager, repository } = setup(1);
    manager.insert.mockRejectedValue(new Error('constraint'));

    await expect(
      repository.createPendingWithReservation(purchase),
    ).resolves.toEqual(fail(new UnexpectedError()));
  });
});

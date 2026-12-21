import { DataSource, EntityManager } from 'typeorm';
import {
  deliveryProps,
  stockReservationProps,
  transactionProps,
} from '../../../../../test/fixtures/entities';
import { UnexpectedError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { Delivery } from '../../../deliveries/domain/delivery';
import { DeliveryMapper } from '../../../deliveries/infrastructure/persistence/delivery.mapper';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity';
import { StockReservation } from '../../../products/domain/stock-reservation';
import { StockReservationMapper } from '../../../products/infrastructure/persistence/stock-reservation.mapper';
import { StockReservationOrmEntity } from '../../../products/infrastructure/persistence/stock-reservation.orm-entity';
import { settlementFor } from '../../domain/settlement';
import { Transaction } from '../../domain/transaction';
import { TransactionMapper } from './transaction.mapper';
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

describe('TypeOrmTransactionRepository, payment', () => {
  const setupReads = (rows: unknown[]) => {
    const builder = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const findOneBy = jest.fn();
    rows.forEach((row) => findOneBy.mockResolvedValueOnce(row));
    const dataSource = {
      manager: { findOneBy },
      createQueryBuilder: jest.fn(() => builder),
    };
    return {
      builder,
      findOneBy,
      repository: new TypeOrmTransactionRepository(
        dataSource as unknown as DataSource,
      ),
    };
  };

  it('reads a purchase with its reservation and delivery', async () => {
    const { repository, findOneBy } = setupReads([
      TransactionMapper.toPersistence(purchase.transaction),
      StockReservationMapper.toPersistence(purchase.reservation),
      DeliveryMapper.toPersistence(purchase.delivery),
    ]);

    await expect(
      repository.findPurchase(purchase.transaction.id),
    ).resolves.toEqual(ok(purchase));
    expect(findOneBy).toHaveBeenCalledWith(StockReservationOrmEntity, {
      transactionId: purchase.transaction.id,
    });
  });

  it('returns null for a missing transaction, and fails for an incomplete purchase', async () => {
    await expect(
      setupReads([null, null, null]).repository.findPurchase('x'),
    ).resolves.toEqual(ok(null));
    await expect(
      setupReads([
        TransactionMapper.toPersistence(purchase.transaction),
        null,
        null,
      ]).repository.findPurchase('x'),
    ).resolves.toEqual(fail(new UnexpectedError()));
  });

  it('claims only a pending, unsent transaction with a live reservation', async () => {
    const { repository, builder } = setupReads([]);
    const now = new Date('2026-01-15T10:05:00.000Z');

    await expect(
      repository.claimForPayment(purchase.transaction.id, now),
    ).resolves.toEqual(ok(true));
    expect(builder.set).toHaveBeenCalledWith({ paymentRequestedAt: now });
    const conditions = builder.andWhere.mock.calls.map(([sql]) => sql);
    expect(conditions).toEqual(
      expect.arrayContaining([
        'payment_requested_at IS NULL',
        'external_id IS NULL',
        expect.stringContaining('r.expires_at > :now'),
      ]),
    );
    expect(builder.setParameters).toHaveBeenCalledWith({
      id: purchase.transaction.id,
      now,
      pending: 'PENDING',
      active: 'ACTIVE',
    });

    builder.execute.mockResolvedValue({ affected: 0 });
    await expect(
      repository.claimForPayment(purchase.transaction.id, now),
    ).resolves.toEqual(ok(false));
  });

  it('frees the claim and records the gateway id only while there is none', async () => {
    const { repository, builder } = setupReads([]);

    await expect(repository.releasePaymentClaim('x')).resolves.toEqual(
      ok(undefined),
    );
    expect(builder.set).toHaveBeenLastCalledWith({ paymentRequestedAt: null });
    await expect(repository.recordExternalId('x', 'ext-1')).resolves.toEqual(
      ok(undefined),
    );
    expect(builder.set).toHaveBeenLastCalledWith({ externalId: 'ext-1' });
    expect(builder.andWhere).toHaveBeenCalledWith('external_id IS NULL');
  });

  it('turns database failures into an UnexpectedError', async () => {
    const { repository, builder } = setupReads([]);
    builder.execute.mockRejectedValue(new Error('down'));

    for (const result of await Promise.all([
      repository.claimForPayment('x', new Date()),
      repository.releasePaymentClaim('x'),
      repository.recordExternalId('x', 'ext-1'),
    ])) {
      expect(result).toEqual(fail(new UnexpectedError()));
    }
  });
});

describe('TypeOrmTransactionRepository, finalize', () => {
  const approved = settlementFor('APPROVED');
  const declined = settlementFor('DECLINED');

  const setupFinalize = (
    row: TransactionOrmEntity | null,
    reservationAffected = 1,
  ) => {
    const builder = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const manager = {
      findOne: jest.fn().mockResolvedValue(row),
      update: jest.fn((entity: unknown) =>
        Promise.resolve({
          affected:
            entity === StockReservationOrmEntity ? reservationAffected : 1,
        }),
      ),
      createQueryBuilder: jest.fn(() => builder),
    };
    const dataSource = {
      transaction: jest.fn((work: (m: EntityManager) => Promise<unknown>) =>
        work(manager as unknown as EntityManager),
      ),
    };
    return {
      builder,
      manager,
      repository: new TypeOrmTransactionRepository(
        dataSource as unknown as DataSource,
      ),
    };
  };
  const pendingRow = () =>
    TransactionMapper.toPersistence(purchase.transaction);

  it('locks the row, then sells the units and assigns the delivery when approved', async () => {
    const { manager, builder, repository } = setupFinalize(pendingRow());

    await expect(repository.finalize('x', approved, 'OK')).resolves.toEqual(
      ok('finalized'),
    );

    expect(manager.findOne).toHaveBeenCalledWith(TransactionOrmEntity, {
      where: { id: 'x' },
      lock: { mode: 'pessimistic_write' },
    });
    expect(manager.update).toHaveBeenCalledWith(
      TransactionOrmEntity,
      { id: 'x' },
      { status: 'APPROVED', statusMessage: 'OK' },
    );
    expect(manager.update).toHaveBeenCalledWith(
      StockReservationOrmEntity,
      { transactionId: purchase.transaction.id, status: 'ACTIVE' },
      { status: 'CONSUMED' },
    );
    expect(manager.update).toHaveBeenCalledWith(
      DeliveryOrmEntity,
      { transactionId: 'x', status: 'PENDING' },
      { status: 'ASSIGNED' },
    );
    const [[set]] = builder.set.mock.calls as [[Record<string, () => string>]];
    expect(set.reservedStock()).toBe('reserved_stock - :quantity');
    expect(set.stock()).toBe('stock - :quantity');
    expect(builder.setParameters).toHaveBeenCalledWith({
      productId: purchase.transaction.productId,
      quantity: purchase.transaction.quantity,
    });
  });

  it('only frees the reserved units when declined', async () => {
    const { builder, repository } = setupFinalize(pendingRow());

    await repository.finalize('x', declined, null);

    const [[set]] = builder.set.mock.calls as [[Record<string, unknown>]];
    expect(Object.keys(set)).toEqual(['reservedStock']);
  });

  it('does not move units of a reservation that was no longer active', async () => {
    const { builder, repository } = setupFinalize(pendingRow(), 0);

    await expect(repository.finalize('x', approved, null)).resolves.toEqual(
      ok('finalized'),
    );
    expect(builder.execute).not.toHaveBeenCalled();
  });

  it('changes nothing for a missing or already final transaction', async () => {
    const missing = setupFinalize(null);
    await expect(
      missing.repository.finalize('x', approved, null),
    ).resolves.toEqual(ok('not-found'));

    const final = TransactionMapper.toPersistence(
      Transaction.restore(transactionProps({ status: 'DECLINED' })),
    );
    const done = setupFinalize(final);
    await expect(
      done.repository.finalize('x', approved, null),
    ).resolves.toEqual(ok('already-final'));
    expect(done.manager.update).not.toHaveBeenCalled();
  });

  it('turns a database failure into an UnexpectedError', async () => {
    const { manager, repository } = setupFinalize(pendingRow());
    manager.update.mockRejectedValue(new Error('down'));

    await expect(repository.finalize('x', approved, null)).resolves.toEqual(
      fail(new UnexpectedError()),
    );
  });
});

describe('TypeOrmTransactionRepository, expiry', () => {
  it('skips a requested payment when finalizing only unsent ones', async () => {
    for (const sent of [
      { paymentRequestedAt: new Date() },
      { externalId: 'ext-1' },
    ]) {
      const manager = {
        findOne: jest
          .fn()
          .mockResolvedValue(
            TransactionMapper.toPersistence(
              Transaction.restore(transactionProps(sent)),
            ),
          ),
        update: jest.fn(),
      };
      const repository = new TypeOrmTransactionRepository({
        transaction: (work: (m: EntityManager) => Promise<unknown>) =>
          work(manager as unknown as EntityManager),
      } as unknown as DataSource);

      await expect(
        repository.finalize('x', settlementFor('ERROR'), null, {
          onlyIfUnsent: true,
        }),
      ).resolves.toEqual(ok('skipped'));
      expect(manager.update).not.toHaveBeenCalled();
    }
  });

  it('finds unsent purchases whose active reservation expired', async () => {
    const query = jest.fn().mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    const repository = new TypeOrmTransactionRepository({
      query,
    } as unknown as DataSource);
    const now = new Date('2026-01-15T10:30:00.000Z');

    await expect(repository.findExpiredUnsent(now, 50)).resolves.toEqual(
      ok(['a', 'b']),
    );
    const [sql, parameters] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('t.payment_requested_at IS NULL');
    expect(sql).toContain('r.expires_at <= $3');
    expect(parameters).toEqual(['PENDING', 'ACTIVE', now, 50]);

    query.mockRejectedValue(new Error('down'));
    await expect(repository.findExpiredUnsent(now, 50)).resolves.toEqual(
      fail(new UnexpectedError()),
    );
  });
});

describe('TypeOrmTransactionRepository, findByReference', () => {
  it('finds a transaction by its reference, or null', async () => {
    const findOneBy = jest
      .fn()
      .mockResolvedValueOnce(
        TransactionMapper.toPersistence(purchase.transaction),
      )
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('down'));
    const repository = new TypeOrmTransactionRepository({
      manager: { findOneBy },
    } as unknown as DataSource);

    await expect(repository.findByReference('TX-1')).resolves.toEqual(
      ok(purchase.transaction),
    );
    expect(findOneBy).toHaveBeenCalledWith(TransactionOrmEntity, {
      reference: 'TX-1',
    });
    await expect(repository.findByReference('TX-1')).resolves.toEqual(ok(null));
    await expect(repository.findByReference('TX-1')).resolves.toEqual(
      fail(new UnexpectedError()),
    );
  });
});

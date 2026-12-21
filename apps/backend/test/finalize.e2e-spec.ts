import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { Customer } from '../src/modules/customers/domain/customer';
import { CustomerMapper } from '../src/modules/customers/infrastructure/persistence/customer.mapper';
import { Product } from '../src/modules/products/domain/product';
import { ProductMapper } from '../src/modules/products/infrastructure/persistence/product.mapper';
import { FinalizeTransactionUseCase } from '../src/modules/transactions/application/finalize-transaction.use-case';
import { TransactionStatus } from '../src/modules/transactions/domain/transaction';
import { truncateAll } from './fixtures/database';
import { customerProps, IDS, productProps } from './fixtures/entities';

interface State {
  stock: number;
  reserved_stock: number;
  transaction: string;
  status_message: string | null;
  reservation: string;
  delivery: string;
}

describe('Finalize transaction (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let finalize: FinalizeTransactionUseCase;

  const openPurchase = async (quantity = 2) => {
    const { body } = await request(app.getHttpServer())
      .post('/transactions')
      .send({
        productId: IDS.product,
        customerId: IDS.customer,
        quantity,
        delivery: {
          address: 'Calle 10 # 43-12',
          city: 'Medellín',
          region: 'Antioquia',
        },
      })
      .expect(201);
    return (body as { id: string }).id;
  };

  const stateOf = async (id: string): Promise<State> => {
    const [row] = await dataSource.query<State[]>(
      `SELECT p.stock, p.reserved_stock, t.status AS transaction, t.status_message,
              r.status AS reservation, d.status AS delivery
         FROM transactions t
         JOIN products p ON p.id = t.product_id
         JOIN stock_reservations r ON r.transaction_id = t.id
         JOIN deliveries d ON d.transaction_id = t.id
        WHERE t.id = $1`,
      [id],
    );
    return row;
  };

  const settle = (
    id: string,
    status: TransactionStatus,
    statusMessage: string | null = null,
  ) => finalize.execute({ transactionId: id, status, statusMessage });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);
    finalize = app.get(FinalizeTransactionUseCase);
  });

  beforeEach(async () => {
    await truncateAll(dataSource);
    await dataSource.manager.save([
      ProductMapper.toPersistence(
        Product.restore(productProps({ stock: 5, reservedStock: 0 })),
      ),
      CustomerMapper.toPersistence(Customer.restore(customerProps())),
    ]);
  });

  afterAll(() => app.close());

  it('APPROVED reduces stock and reservedStock together and assigns the delivery', async () => {
    const id = await openPurchase(2);

    const result = await settle(id, 'APPROVED', 'Aprobada');

    expect(result).toMatchObject({
      ok: true,
      value: { transaction: { status: 'APPROVED' } },
    });
    await expect(stateOf(id)).resolves.toEqual({
      stock: 3,
      reserved_stock: 0,
      transaction: 'APPROVED',
      status_message: 'Aprobada',
      reservation: 'CONSUMED',
      delivery: 'ASSIGNED',
    });
  });

  it.each(['DECLINED', 'ERROR', 'VOIDED'] as const)(
    '%s only releases the reservation and cancels the delivery',
    async (status) => {
      const id = await openPurchase(2);

      await settle(id, status, 'Fondos insuficientes');

      await expect(stateOf(id)).resolves.toEqual({
        stock: 5,
        reserved_stock: 0,
        transaction: status,
        status_message: 'Fondos insuficientes',
        reservation: 'RELEASED',
        delivery: 'CANCELLED',
      });
    },
  );

  it('PENDING changes nothing', async () => {
    const id = await openPurchase(2);

    await settle(id, 'PENDING');

    await expect(stateOf(id)).resolves.toMatchObject({
      stock: 5,
      reserved_stock: 2,
      transaction: 'PENDING',
      reservation: 'ACTIVE',
      delivery: 'PENDING',
    });
  });

  it('is idempotent: repeating it, even with another status, moves the stock once', async () => {
    const id = await openPurchase(2);

    await settle(id, 'APPROVED');
    await settle(id, 'APPROVED');
    const late = await settle(id, 'DECLINED');

    expect(late).toMatchObject({
      value: { transaction: { status: 'APPROVED' } },
    });
    await expect(stateOf(id)).resolves.toMatchObject({
      stock: 3,
      reserved_stock: 0,
      transaction: 'APPROVED',
    });
  });

  it('moves the stock once under concurrent finalizations', async () => {
    const id = await openPurchase(2);
    const other = await openPurchase(1);

    await Promise.all([
      ...Array.from({ length: 5 }, () => settle(id, 'APPROVED')),
      ...Array.from({ length: 5 }, () => settle(other, 'DECLINED')),
    ]);

    await expect(stateOf(id)).resolves.toMatchObject({
      stock: 3,
      reserved_stock: 0,
    });
    await expect(stateOf(other)).resolves.toMatchObject({
      stock: 3,
      reserved_stock: 0,
      reservation: 'RELEASED',
    });
  });

  it('frees the units for a new purchase after a decline', async () => {
    const first = await openPurchase(5);
    await request(app.getHttpServer())
      .post('/transactions')
      .send({
        productId: IDS.product,
        customerId: IDS.customer,
        quantity: 1,
        delivery: { address: 'Calle 1', city: 'Cali', region: 'Valle' },
      })
      .expect(409);

    await settle(first, 'DECLINED');

    await openPurchase(5);
  });

  it('fails with TRANSACTION_NOT_FOUND', async () => {
    const result = await settle(
      '00000000-0000-4000-8000-000000000000',
      'APPROVED',
    );

    expect(result.match({ ok: () => '', fail: (e) => e.code })).toBe(
      'TRANSACTION_NOT_FOUND',
    );
  });
});

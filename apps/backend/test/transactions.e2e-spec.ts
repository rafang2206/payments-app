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
import { truncateAll } from './fixtures/database';
import { customerProps, IDS, productProps } from './fixtures/entities';
import { validEnv } from './fixtures/env';

const PRICE = 12_990_000;
const BASE_FEE = Number(validEnv.BASE_FEE_IN_CENTS);
const DELIVERY_FEE = Number(validEnv.DELIVERY_FEE_IN_CENTS);

const body = (overrides: object = {}) => ({
  productId: IDS.product,
  customerId: IDS.customer,
  quantity: 2,
  delivery: {
    address: 'Calle 10 # 43-12',
    city: 'Medellín',
    region: 'Antioquia',
    postalCode: '050021',
  },
  ...overrides,
});

describe('Transactions (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const stockOf = async () => {
    const [row] = await dataSource.query<
      { stock: number; reserved_stock: number }[]
    >('SELECT stock, reserved_stock FROM products WHERE id = $1', [
      IDS.product,
    ]);
    return row;
  };

  const count = async (table: string) => {
    const [{ n }] = await dataSource.query<{ n: number }[]>(
      `SELECT count(*)::int AS n FROM ${table}`,
    );
    return n;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await truncateAll(dataSource);
    await dataSource.manager.save([
      ProductMapper.toPersistence(
        Product.restore(
          productProps({ priceInCents: PRICE, stock: 5, reservedStock: 0 }),
        ),
      ),
      CustomerMapper.toPersistence(Customer.restore(customerProps())),
    ]);
  });

  afterAll(() => app.close());

  describe('POST /transactions', () => {
    it('opens a PENDING purchase, computes the amounts and reserves the units', async () => {
      const before = Date.now();

      const { body: created } = await request(app.getHttpServer())
        .post('/transactions')
        .send(body())
        .expect(201);

      expect(created).toEqual({
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        reference: expect.stringMatching(/^TX-[0-9A-F]{32}$/),
        status: 'PENDING',
        statusMessage: null,
        productId: IDS.product,
        customerId: IDS.customer,
        quantity: 2,
        currency: 'COP',
        amounts: {
          productAmountInCents: PRICE * 2,
          baseFeeInCents: BASE_FEE,
          deliveryFeeInCents: DELIVERY_FEE,
          totalInCents: PRICE * 2 + BASE_FEE + DELIVERY_FEE,
        },
        paymentSent: false,
        reservationExpiresAt: expect.any(String),
        delivery: expect.objectContaining({
          transactionId: created.id,
          city: 'Medellín',
          status: 'PENDING',
          editable: true,
        }),
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
      const ttl =
        Date.parse(created.reservationExpiresAt) -
        Date.parse(created.createdAt);
      expect(ttl).toBe(Number(validEnv.RESERVATION_TTL_MINUTES) * 60_000);
      expect(Date.parse(created.createdAt)).toBeGreaterThanOrEqual(
        before - 1000,
      );

      // Reserving is not reducing: only reserved_stock moves.
      await expect(stockOf()).resolves.toEqual({ stock: 5, reserved_stock: 2 });
      const [reservation] = await dataSource.query(
        'SELECT quantity, status FROM stock_reservations WHERE transaction_id = $1',
        [created.id],
      );
      expect(reservation).toEqual({ quantity: 2, status: 'ACTIVE' });
      await request(app.getHttpServer())
        .get(`/deliveries/${created.delivery.id}`)
        .expect(200);
    });

    it('accepts a delivery without postal code', async () => {
      const { delivery } = body();
      const { postalCode: _omitted, ...withoutPostalCode } = delivery;

      const { body: created } = await request(app.getHttpServer())
        .post('/transactions')
        .send(body({ delivery: withoutPostalCode }))
        .expect(201);

      expect(created.delivery.postalCode).toBeNull();
    });

    it('answers 409 INSUFFICIENT_STOCK and stores nothing when units run out', async () => {
      await request(app.getHttpServer())
        .post('/transactions')
        .send(body({ quantity: 4 }))
        .expect(201);

      await request(app.getHttpServer())
        .post('/transactions')
        .send(body({ quantity: 2 }))
        .expect(409)
        .expect((res) => expect(res.body.code).toBe('INSUFFICIENT_STOCK'));

      await expect(stockOf()).resolves.toEqual({ stock: 5, reserved_stock: 4 });
      await expect(count('transactions')).resolves.toBe(1);
      await expect(count('deliveries')).resolves.toBe(1);
    });

    it('never reserves more than the available units under concurrent purchases', async () => {
      const responses = await Promise.all(
        Array.from({ length: 8 }, () =>
          request(app.getHttpServer())
            .post('/transactions')
            .send(body({ quantity: 1 })),
        ),
      );

      const statuses = responses.map((r) => r.status);
      expect(statuses.filter((s) => s === 201)).toHaveLength(5);
      expect(statuses.filter((s) => s === 409)).toHaveLength(3);
      await expect(stockOf()).resolves.toEqual({ stock: 5, reserved_stock: 5 });
      await expect(count('stock_reservations')).resolves.toBe(5);
    });

    it.each([
      [
        'PRODUCT_NOT_FOUND',
        { productId: '00000000-0000-4000-8000-000000000000' },
      ],
      [
        'CUSTOMER_NOT_FOUND',
        { customerId: '00000000-0000-4000-8000-000000000000' },
      ],
    ])('answers 404 %s', async (code, overrides) => {
      await request(app.getHttpServer())
        .post('/transactions')
        .send(body(overrides))
        .expect(404)
        .expect((res) => expect(res.body.code).toBe(code));
    });

    it.each([
      [{ quantity: 0 }, 'quantity'],
      [{ quantity: 1.5 }, 'quantity'],
      [{ quantity: 11 }, 'quantity'],
      [{ productId: 'abc' }, 'productId'],
      [{ delivery: { city: 'Cali' } }, 'delivery.address'],
      [{ totalInCents: 1 }, ''],
      [{ status: 'APPROVED' }, ''],
    ])('answers 400 for %p', async (overrides, field) => {
      const { body: error } = await request(app.getHttpServer())
        .post('/transactions')
        .send(body(overrides))
        .expect(400);

      expect(error).toMatchObject({
        code: 'INVALID_REQUEST',
        errors: expect.arrayContaining([expect.objectContaining({ field })]),
      });
      await expect(count('transactions')).resolves.toBe(0);
    });
  });
});

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { Customer } from '../src/modules/customers/domain/customer';
import { CustomerMapper } from '../src/modules/customers/infrastructure/persistence/customer.mapper';
import { FETCH } from '../src/modules/payment-gateway/infrastructure/gateways/gateway-http.client';
import { Product } from '../src/modules/products/domain/product';
import { ProductMapper } from '../src/modules/products/infrastructure/persistence/product.mapper';
import { ReservationExpiryJob } from '../src/modules/transactions/infrastructure/jobs/reservation-expiry.job';
import { DELAY } from '../src/shared/domain/delay';
import { truncateAll } from './fixtures/database';
import { customerProps, IDS, productProps } from './fixtures/entities';
import { FakeGateway } from './fixtures/fake-gateway';
import { jsonResponse } from './fixtures/payment-gateway';

const gatewayAnswer = (status: string, statusMessage: string | null = null) =>
  jsonResponse(200, {
    data: {
      id: 'ext-9',
      reference: 'any',
      status,
      status_message: statusMessage,
    },
  });

describe('Transaction status (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const gateway = new FakeGateway();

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

  const get = (id: string) =>
    request(app.getHttpServer()).get(`/transactions/${id}`);

  const stock = async () => {
    const [row] = await dataSource.query<
      { stock: number; reserved_stock: number }[]
    >('SELECT stock, reserved_stock FROM products WHERE id = $1', [
      IDS.product,
    ]);
    return row;
  };

  const expireReservation = (id: string) =>
    dataSource.query(
      "UPDATE stock_reservations SET expires_at = now() - interval '1 minute' WHERE transaction_id = $1",
      [id],
    );

  /** Leaves the purchase as B10 does after sending it without a final answer. */
  const markSent = (id: string) =>
    dataSource.query(
      "UPDATE transactions SET payment_requested_at = now(), external_id = 'ext-9' WHERE id = $1",
      [id],
    );

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(FETCH)
      .useValue(gateway.fetch)
      .overrideProvider(DELAY)
      .useValue({ wait: () => Promise.resolve() })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    gateway.reset();
    await truncateAll(dataSource);
    await dataSource.manager.save([
      ProductMapper.toPersistence(
        Product.restore(productProps({ stock: 5, reservedStock: 0 })),
      ),
      CustomerMapper.toPersistence(Customer.restore(customerProps())),
    ]);
  });

  afterAll(() => app.close());

  describe('GET /transactions/:id', () => {
    it('returns an unsent purchase as it is, without calling the gateway', async () => {
      const id = await openPurchase();

      const { body } = await get(id).expect(200);

      expect(body).toMatchObject({
        id,
        status: 'PENDING',
        statusMessage: null,
        paymentSent: false,
        amounts: { totalInCents: expect.any(Number) },
        delivery: { transactionId: id, status: 'PENDING', editable: true },
      });
      expect(gateway.reads).toBe(0);
    });

    it('syncs a sent purchase with the gateway and finalizes it', async () => {
      const id = await openPurchase();
      await markSent(id);
      gateway.answerReads(gatewayAnswer('APPROVED', 'Aprobada'));

      const { body } = await get(id).expect(200);

      expect(body).toMatchObject({
        status: 'APPROVED',
        statusMessage: 'Aprobada',
        delivery: { status: 'ASSIGNED', editable: false },
      });
      await expect(stock()).resolves.toEqual({ stock: 3, reserved_stock: 0 });

      // Once final, it is not read from the gateway again.
      await get(id).expect(200);
      expect(gateway.reads).toBe(1);
    });

    it('keeps a sent purchase PENDING while the gateway has not settled, or cannot be read', async () => {
      const id = await openPurchase();
      await markSent(id);
      gateway.answerReads(gatewayAnswer('PENDING'), {
        reject: new TypeError('fetch failed'),
      });

      await get(id)
        .expect(200)
        .expect((res) => expect(res.body.status).toBe('PENDING'));
      await get(id)
        .expect(200)
        .expect((res) => expect(res.body.status).toBe('PENDING'));
      await expect(stock()).resolves.toEqual({ stock: 5, reserved_stock: 2 });
    });

    it('expires an unsent purchase whose reservation ended and frees its units', async () => {
      const id = await openPurchase();
      await expireReservation(id);

      const { body } = await get(id).expect(200);

      expect(body).toMatchObject({
        status: 'ERROR',
        statusMessage: 'The reservation expired before the payment was sent',
        delivery: { status: 'CANCELLED' },
      });
      await expect(stock()).resolves.toEqual({ stock: 5, reserved_stock: 0 });
    });

    it('never expires a purchase whose payment was requested', async () => {
      const id = await openPurchase();
      await dataSource.query(
        'UPDATE transactions SET payment_requested_at = now() WHERE id = $1',
        [id],
      );
      await expireReservation(id);

      await get(id)
        .expect(200)
        .expect((res) =>
          expect(res.body).toMatchObject({
            status: 'PENDING',
            paymentSent: true,
          }),
        );
      await expect(stock()).resolves.toEqual({ stock: 5, reserved_stock: 2 });
    });

    it('answers 404 and 400', async () => {
      await get('00000000-0000-4000-8000-000000000000')
        .expect(404)
        .expect((res) => expect(res.body.code).toBe('TRANSACTION_NOT_FOUND'));
      await get('abc')
        .expect(400)
        .expect((res) => expect(res.body.code).toBe('INVALID_TRANSACTION_ID'));
    });
  });

  describe('ReservationExpiryJob', () => {
    it('releases every expired unsent reservation, and nothing else', async () => {
      const expired = [await openPurchase(1), await openPurchase(1)];
      const live = await openPurchase(1);
      const claimed = await openPurchase(1);
      for (const id of [...expired, claimed]) {
        await expireReservation(id);
      }
      await dataSource.query(
        'UPDATE transactions SET payment_requested_at = now() WHERE id = $1',
        [claimed],
      );

      await app.get(ReservationExpiryJob).run();

      const rows = await dataSource.query<{ id: string; status: string }[]>(
        'SELECT id, status FROM transactions',
      );
      const statusOf = (id: string) =>
        rows.find((row) => row.id === id)?.status;
      expect(expired.map(statusOf)).toEqual(['ERROR', 'ERROR']);
      expect(statusOf(live)).toBe('PENDING');
      expect(statusOf(claimed)).toBe('PENDING');
      await expect(stock()).resolves.toEqual({ stock: 5, reserved_stock: 2 });
    });
  });
});

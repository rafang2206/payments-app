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
import { DELAY } from '../src/shared/domain/delay';
import { truncateAll } from './fixtures/database';
import { customerProps, IDS, productProps } from './fixtures/entities';
import { validEnv } from './fixtures/env';
import { jsonResponse } from './fixtures/payment-gateway';

const CARD_TOKEN = 'tok_test_e2e_4242';
const payment = {
  cardToken: CARD_TOKEN,
  installments: 1,
  acceptanceToken: 'jwt-acceptance',
  personalDataAuthToken: 'jwt-personal-data',
};

type Answer = Response | { reject: unknown };

/**
 * Stands in for the gateway's HTTP API: every request goes through the real
 * adapter, and the answers are queued per endpoint.
 */
class FakeGateway {
  readonly created: Record<string, unknown>[] = [];
  private readonly creates: Answer[] = [];
  private readonly reads: Answer[] = [];

  answerCreate(...answers: Answer[]) {
    this.creates.push(...answers);
  }

  answerReads(...answers: Answer[]) {
    this.reads.push(...answers);
  }

  reset() {
    this.created.length = 0;
    this.creates.length = 0;
    this.reads.length = 0;
  }

  readonly fetch = (input: string | URL | Request, init?: RequestInit) => {
    const url = input as string;
    expect(url.startsWith(validEnv.PAYMENT_API_URL)).toBe(true);
    const queue = init?.method === 'POST' ? this.creates : this.reads;
    if (init?.method === 'POST') {
      this.created.push(
        JSON.parse(init.body as string) as Record<string, unknown>,
      );
    }
    const answer =
      queue.shift() ?? jsonResponse(500, { error: { type: 'NO_ANSWER' } });
    return 'reject' in answer
      ? Promise.reject(answer.reject)
      : Promise.resolve(answer);
  };
}

const gatewayTransaction = (status: string, reference = 'any') =>
  jsonResponse(status === 'PENDING' ? 201 : 200, {
    data: { id: 'ext-123', reference, status, status_message: null },
  });

describe('Payments (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const gateway = new FakeGateway();

  const openPurchase = async () => {
    const { body } = await request(app.getHttpServer())
      .post('/transactions')
      .send({
        productId: IDS.product,
        customerId: IDS.customer,
        quantity: 2,
        delivery: {
          address: 'Calle 10 # 43-12',
          city: 'Medellín',
          region: 'Antioquia',
        },
      })
      .expect(201);
    return body as {
      id: string;
      reference: string;
      amounts: { totalInCents: number };
    };
  };

  const pay = (id: string) =>
    request(app.getHttpServer())
      .post(`/transactions/${id}/payment`)
      .send(payment);

  const rowOf = async (id: string) => {
    const [row] = await dataSource.query<
      {
        status: string;
        external_id: string | null;
        payment_requested_at: Date | null;
      }[]
    >(
      'SELECT status, external_id, payment_requested_at FROM transactions WHERE id = $1',
      [id],
    );
    return row;
  };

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

  it('sends the server-computed, signed amount once and returns the final status', async () => {
    const purchase = await openPurchase();
    gateway.answerCreate(gatewayTransaction('PENDING', purchase.reference));
    gateway.answerReads(
      gatewayTransaction('PENDING', purchase.reference),
      gatewayTransaction('APPROVED', purchase.reference),
    );

    const { body } = await pay(purchase.id).expect(200);

    expect(body).toEqual({
      transactionId: purchase.id,
      reference: purchase.reference,
      externalId: 'ext-123',
      status: 'APPROVED',
      statusMessage: null,
      totalInCents: purchase.amounts.totalInCents,
      currency: 'COP',
    });
    expect(gateway.created).toHaveLength(1);
    expect(gateway.created[0]).toMatchObject({
      reference: purchase.reference,
      amount_in_cents: purchase.amounts.totalInCents,
      currency: 'COP',
      signature: expect.stringMatching(/^[0-9a-f]{64}$/),
      customer_email: 'ana.gomez@example.com',
      payment_method: { type: 'CARD', token: CARD_TOKEN, installments: 1 },
    });
    const row = await rowOf(purchase.id);
    expect(row).toMatchObject({ external_id: 'ext-123', status: 'APPROVED' });
    expect(row.payment_requested_at).not.toBeNull();
    // The approved units left the stock and are no longer reserved.
    const [product] = await dataSource.query(
      'SELECT stock, reserved_stock FROM products WHERE id = $1',
      [IDS.product],
    );
    expect(product).toEqual({ stock: 3, reserved_stock: 0 });
  });

  it('releases the units when the gateway declines', async () => {
    const purchase = await openPurchase();
    gateway.answerCreate(
      jsonResponse(201, {
        data: {
          id: 'ext-123',
          reference: purchase.reference,
          status: 'DECLINED',
          status_message: 'Fondos insuficientes',
        },
      }),
    );

    const { body } = await pay(purchase.id).expect(200);

    expect(body).toMatchObject({
      status: 'DECLINED',
      statusMessage: 'Fondos insuficientes',
    });
    const [product] = await dataSource.query(
      'SELECT stock, reserved_stock FROM products WHERE id = $1',
      [IDS.product],
    );
    expect(product).toEqual({ stock: 5, reserved_stock: 0 });
  });

  it('never stores the card token', async () => {
    const purchase = await openPurchase();
    gateway.answerCreate(gatewayTransaction('APPROVED'));

    await pay(purchase.id).expect(200);

    const dump = JSON.stringify(
      await Promise.all(
        ['transactions', 'stock_reservations', 'deliveries', 'customers'].map(
          (table) => dataSource.query(`SELECT * FROM ${table}`),
        ),
      ),
    );
    expect(dump).not.toContain(CARD_TOKEN);
  });

  it('answers PENDING when the gateway has not settled in time', async () => {
    const purchase = await openPurchase();
    gateway.answerCreate(gatewayTransaction('PENDING'));
    gateway.answerReads(
      ...Array.from({ length: 5 }, () => gatewayTransaction('PENDING')),
    );

    const { body } = await pay(purchase.id).expect(200);

    expect(body.status).toBe('PENDING');
    await expect(rowOf(purchase.id)).resolves.toMatchObject({
      status: 'PENDING',
      external_id: 'ext-123',
    });
  });

  it('charges once: a second request answers 409 without calling the gateway', async () => {
    const purchase = await openPurchase();
    gateway.answerCreate(gatewayTransaction('APPROVED'));
    await pay(purchase.id).expect(200);

    await pay(purchase.id)
      .expect(409)
      .expect((res) =>
        expect(res.body.code).toBe('TRANSACTION_ALREADY_PROCESSED'),
      );
    expect(gateway.created).toHaveLength(1);
  });

  it('charges once under concurrent requests', async () => {
    const purchase = await openPurchase();
    gateway.answerCreate(gatewayTransaction('APPROVED'));

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => pay(purchase.id)),
    );

    expect(responses.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 409, 409, 409, 409,
    ]);
    expect(gateway.created).toHaveLength(1);
  });

  it('answers 409 RESERVATION_EXPIRED without calling the gateway', async () => {
    const purchase = await openPurchase();
    await dataSource.query(
      "UPDATE stock_reservations SET expires_at = now() - interval '1 minute' WHERE transaction_id = $1",
      [purchase.id],
    );

    await pay(purchase.id)
      .expect(409)
      .expect((res) => expect(res.body.code).toBe('RESERVATION_EXPIRED'));
    expect(gateway.created).toHaveLength(0);
  });

  it('lets the buyer retry after the gateway rejects the request', async () => {
    const purchase = await openPurchase();
    gateway.answerCreate(
      jsonResponse(422, {
        error: { type: 'INPUT_VALIDATION_ERROR', messages: { token: ['x'] } },
      }),
      gatewayTransaction('APPROVED'),
    );

    await pay(purchase.id)
      .expect(502)
      .expect((res) => expect(res.body.code).toBe('PAYMENT_GATEWAY_REJECTED'));
    expect((await rowOf(purchase.id)).payment_requested_at).toBeNull();

    await pay(purchase.id).expect(200);
    expect(gateway.created).toHaveLength(2);
  });

  it('never sends again after a timeout, since the payment may exist', async () => {
    const purchase = await openPurchase();
    gateway.answerCreate({ reject: new DOMException('slow', 'TimeoutError') });

    await pay(purchase.id)
      .expect(502)
      .expect((res) => expect(res.body.code).toBe('PAYMENT_GATEWAY_TIMEOUT'));
    await pay(purchase.id).expect(409);
    expect(gateway.created).toHaveLength(1);
  });

  it('answers 404, and 400 for a malformed id or body', async () => {
    await pay('00000000-0000-4000-8000-000000000000')
      .expect(404)
      .expect((res) => expect(res.body.code).toBe('TRANSACTION_NOT_FOUND'));
    await pay('abc')
      .expect(400)
      .expect((res) => expect(res.body.code).toBe('INVALID_TRANSACTION_ID'));

    const purchase = await openPurchase();
    for (const body of [
      { ...payment, installments: 0 },
      { ...payment, cardToken: '' },
      { ...payment, amountInCents: 100 },
    ]) {
      await request(app.getHttpServer())
        .post(`/transactions/${purchase.id}/payment`)
        .send(body)
        .expect(400);
    }
    expect(gateway.created).toHaveLength(0);
  });
});

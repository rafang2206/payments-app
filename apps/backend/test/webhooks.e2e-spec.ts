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
import { signedTransactionEvent } from './fixtures/payment-events';

interface Purchase {
  id: string;
  reference: string;
  amounts: { totalInCents: number };
}

describe('Payment webhook (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const openPurchase = async (): Promise<Purchase> => {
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
    // As B10 leaves it when creating the payment timed out: claimed, no id.
    await dataSource.query(
      'UPDATE transactions SET payment_requested_at = now() WHERE id = $1',
      [(body as Purchase).id],
    );
    return body as Purchase;
  };

  const eventFor = (
    purchase: Purchase,
    status: string,
    amount = purchase.amounts.totalInCents,
  ) =>
    signedTransactionEvent({
      id: 'ext-77',
      reference: purchase.reference,
      status,
      amount_in_cents: amount,
      status_message: status === 'DECLINED' ? 'Fondos insuficientes' : null,
    });

  const send = (body: object, checksum?: string) => {
    const req = request(app.getHttpServer())
      .post('/webhooks/payments')
      .send(body);
    return checksum ? req.set('X-Event-Checksum', checksum) : req;
  };

  const stateOf = async (id: string) => {
    const [row] = await dataSource.query<
      {
        status: string;
        external_id: string | null;
        stock: number;
        reserved_stock: number;
      }[]
    >(
      `SELECT t.status, t.external_id, p.stock, p.reserved_stock
         FROM transactions t JOIN products p ON p.id = t.product_id
        WHERE t.id = $1`,
      [id],
    );
    return row;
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
        Product.restore(productProps({ stock: 5, reservedStock: 0 })),
      ),
      CustomerMapper.toPersistence(Customer.restore(customerProps())),
    ]);
  });

  afterAll(() => app.close());

  it('resolves a payment from a signed event: stores the gateway id and finalizes once', async () => {
    const purchase = await openPurchase();
    const event = eventFor(purchase, 'APPROVED');

    await send(event, event.signature.checksum)
      .expect(200)
      .expect({ received: true });
    await expect(stateOf(purchase.id)).resolves.toEqual({
      status: 'APPROVED',
      external_id: 'ext-77',
      stock: 3,
      reserved_stock: 0,
    });

    // The gateway retries: the repeated event changes nothing.
    await send(event).expect(200);
    await expect(stateOf(purchase.id)).resolves.toMatchObject({
      stock: 3,
      reserved_stock: 0,
    });
  });

  it('releases the units of a declined payment', async () => {
    const purchase = await openPurchase();

    await send(eventFor(purchase, 'DECLINED')).expect(200);

    await expect(stateOf(purchase.id)).resolves.toMatchObject({
      status: 'DECLINED',
      stock: 5,
      reserved_stock: 0,
    });
  });

  it('answers 400 and changes nothing for a forged or tampered event', async () => {
    const purchase = await openPurchase();
    const tampered = eventFor(purchase, 'DECLINED');
    tampered.data.transaction.status = 'APPROVED';

    await send(tampered)
      .expect(400)
      .expect((res) => expect(res.body.code).toBe('INVALID_EVENT_SIGNATURE'));
    await send(eventFor(purchase, 'APPROVED'), 'f'.repeat(64)).expect(400);
    await send({ event: 'transaction.updated' })
      .expect(400)
      .expect((res) => expect(res.body.code).toBe('INVALID_EVENT'));

    await expect(stateOf(purchase.id)).resolves.toMatchObject({
      status: 'PENDING',
      external_id: null,
      reserved_stock: 2,
    });
  });

  it('acknowledges events it does not apply: another reference or another amount', async () => {
    const purchase = await openPurchase();

    await send(
      eventFor({ ...purchase, reference: 'TX-NOT-OURS' }, 'APPROVED'),
    ).expect(200);
    await send(eventFor(purchase, 'APPROVED', 100)).expect(200);

    await expect(stateOf(purchase.id)).resolves.toMatchObject({
      status: 'PENDING',
      reserved_stock: 2,
    });
  });
});

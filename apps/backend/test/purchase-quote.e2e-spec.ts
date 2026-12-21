import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { Product } from '../src/modules/products/domain/product';
import { ProductMapper } from '../src/modules/products/infrastructure/persistence/product.mapper';
import { truncateAll } from './fixtures/database';
import { IDS, productProps } from './fixtures/entities';

describe('Purchase quote (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const quote = (body: object) =>
    request(app.getHttpServer()).post('/transactions/quote').send(body);

  const counts = async () => {
    const [row] = await dataSource.query<
      { transactions: string; reservations: string; reserved: number }[]
    >(
      `SELECT (SELECT count(*) FROM transactions) AS transactions,
              (SELECT count(*) FROM stock_reservations) AS reservations,
              (SELECT reserved_stock FROM products WHERE id = $1) AS reserved`,
      [IDS.product],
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
    await dataSource.manager.save(
      ProductMapper.toPersistence(
        Product.restore(
          productProps({
            priceInCents: 12_990_000,
            stock: 5,
            reservedStock: 2,
          }),
        ),
      ),
    );
  });

  afterAll(() => app.close());

  it('returns the server-computed amounts and reserves nothing', async () => {
    const before = await counts();

    await quote({ productId: IDS.product, quantity: 3 })
      .expect(200)
      .expect({
        productId: IDS.product,
        quantity: 3,
        currency: 'COP',
        unitPriceInCents: 12_990_000,
        amounts: {
          productAmountInCents: 38_970_000,
          baseFeeInCents: 300_000,
          deliveryFeeInCents: 1_000_000,
          totalInCents: 40_270_000,
        },
      });

    expect(await counts()).toEqual(before);
  });

  it('answers 409 INSUFFICIENT_STOCK beyond the available units', async () => {
    await quote({ productId: IDS.product, quantity: 4 })
      .expect(409)
      .expect(({ body }) =>
        expect((body as { code: string }).code).toBe('INSUFFICIENT_STOCK'),
      );
  });

  it('answers 404 for an unknown product', async () => {
    await quote({ productId: IDS.customer, quantity: 1 })
      .expect(404)
      .expect(({ body }) =>
        expect((body as { code: string }).code).toBe('PRODUCT_NOT_FOUND'),
      );
  });

  it.each([
    ['a quantity above 10', { productId: IDS.product, quantity: 11 }],
    ['a product id that is not a UUID', { productId: 'x', quantity: 1 }],
    [
      'an amount from the client',
      { productId: IDS.product, quantity: 1, totalInCents: 1 },
    ],
  ])('rejects %s', async (_, body) => {
    await quote(body).expect(400);
  });
});

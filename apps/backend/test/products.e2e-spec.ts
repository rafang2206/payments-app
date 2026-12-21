import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { seedProducts } from '../src/shared/infrastructure/database/seeds/products.seed';

const HEADPHONES = '5b3c8a1e-2f4d-4e6a-9b7c-1d2e3f4a5b01';
const UNKNOWN = '00000000-0000-4000-8000-000000000000';

describe('Products (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE deliveries, stock_reservations, transactions, customers, products',
    );
    await seedProducts(dataSource);
    // Two of the 15 headphones are reserved by transactions in progress.
    await dataSource.query(
      'UPDATE products SET reserved_stock = 2 WHERE id = $1',
      [HEADPHONES],
    );
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /products', () => {
    it('lists the catalogue ordered by name, with the available stock', async () => {
      const { body } = await request(app.getHttpServer())
        .get('/products')
        .expect(200);

      expect(body).toHaveLength(4);
      expect(body.map((p: { name: string }) => p.name)).toEqual([
        'Audífonos inalámbricos Nébula',
        'Lámpara de escritorio Lumen',
        'Parlante portátil Ola',
        'Reloj inteligente Pulso',
      ]);
      expect(body[0]).toEqual({
        id: HEADPHONES,
        name: 'Audífonos inalámbricos Nébula',
        description: expect.any(String),
        priceInCents: 24_990_000,
        currency: 'COP',
        stock: 15,
        reservedStock: 2,
        availableStock: 13,
        imageUrl: '/products/wireless-headphones.webp',
      });
    });
  });

  describe('GET /products/:id', () => {
    it('returns the product', async () => {
      const { body } = await request(app.getHttpServer())
        .get(`/products/${HEADPHONES}`)
        .expect(200);

      expect(body).toMatchObject({
        id: HEADPHONES,
        priceInCents: 24_990_000,
        availableStock: 13,
      });
    });

    it('answers 404 for an id that does not exist', async () => {
      await request(app.getHttpServer())
        .get(`/products/${UNKNOWN}`)
        .expect(404)
        .expect({
          statusCode: 404,
          code: 'PRODUCT_NOT_FOUND',
          message: `Product ${UNKNOWN} does not exist`,
        });
    });

    it('answers 400 for a malformed id', async () => {
      await request(app.getHttpServer())
        .get('/products/not-a-uuid')
        .expect(400)
        .expect({
          statusCode: 400,
          code: 'INVALID_PRODUCT_ID',
          message: 'The id must be a UUID',
        });
    });
  });

  describe('GET /products/:id/stock', () => {
    it('returns only the stock figures', async () => {
      await request(app.getHttpServer())
        .get(`/products/${HEADPHONES}/stock`)
        .expect(200)
        .expect({
          productId: HEADPHONES,
          stock: 15,
          reservedStock: 2,
          availableStock: 13,
        });
    });

    it('answers 404 for an id that does not exist', async () => {
      await request(app.getHttpServer())
        .get(`/products/${UNKNOWN}/stock`)
        .expect(404);
    });

    it('answers 400 for a malformed id', async () => {
      await request(app.getHttpServer()).get('/products/123/stock').expect(400);
    });
  });

  it('has no endpoint to create products', async () => {
    await request(app.getHttpServer())
      .post('/products')
      .send({ name: 'x' })
      .expect(404);
  });
});

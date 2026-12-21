import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { truncateAll } from './fixtures/database';

const ana = {
  fullName: 'Ana Gómez',
  email: 'ana.gomez@example.com',
  phone: '+57 300 123 4567',
};

describe('Customers (e2e)', () => {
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

  beforeEach(() => truncateAll(dataSource));

  afterAll(() => app.close());

  describe('POST /customers', () => {
    it('creates a new customer with 201', async () => {
      const { body } = await request(app.getHttpServer())
        .post('/customers')
        .send(ana)
        .expect(201);

      expect(body).toEqual({
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        fullName: 'Ana Gómez',
        email: 'ana.gomez@example.com',
        phone: '+573001234567',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
    });

    it('updates the customer with the same email with 200 and keeps its id', async () => {
      const first = await request(app.getHttpServer())
        .post('/customers')
        .send(ana)
        .expect(201);

      const second = await request(app.getHttpServer())
        .post('/customers')
        .send({ ...ana, email: 'ANA.GOMEZ@example.com', phone: '3109876543' })
        .expect(200);

      expect(second.body).toMatchObject({
        id: first.body.id,
        phone: '3109876543',
        createdAt: first.body.createdAt,
      });
      await expect(
        dataSource.query('SELECT count(*)::int AS n FROM customers'),
      ).resolves.toEqual([{ n: 1 }]);
    });

    it('never creates two customers for concurrent requests with one email', async () => {
      const responses = await Promise.all(
        Array.from({ length: 5 }, () =>
          request(app.getHttpServer()).post('/customers').send(ana),
        ),
      );

      expect(responses.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        200, 200, 200, 200, 201,
      ]);
      expect(new Set(responses.map((r) => r.body.id)).size).toBe(1);
    });

    it.each([
      [{ ...ana, email: 'not-an-email' }, 'email'],
      [{ ...ana, phone: '12' }, 'phone'],
      [{ ...ana, fullName: '   ' }, 'fullName'],
      [{ email: ana.email, phone: ana.phone }, 'fullName'],
    ])('answers 400 for %p, naming the field %s', async (payload, field) => {
      const { body } = await request(app.getHttpServer())
        .post('/customers')
        .send(payload)
        .expect(400);

      expect(body).toMatchObject({
        statusCode: 400,
        code: 'INVALID_REQUEST',
        errors: expect.arrayContaining([expect.objectContaining({ field })]),
      });
    });

    it('rejects unknown fields instead of saving them', async () => {
      const { body } = await request(app.getHttpServer())
        .post('/customers')
        .send({ ...ana, id: '00000000-0000-4000-8000-000000000000' })
        .expect(400);

      expect(body.code).toBe('INVALID_REQUEST');
    });
  });

  describe('GET /customers/:id', () => {
    it('returns the customer', async () => {
      const created = await request(app.getHttpServer())
        .post('/customers')
        .send(ana);

      await request(app.getHttpServer())
        .get(`/customers/${created.body.id}`)
        .expect(200)
        .expect(created.body);
    });

    it('answers 404 for an id that does not exist', async () => {
      await request(app.getHttpServer())
        .get('/customers/00000000-0000-4000-8000-000000000000')
        .expect(404)
        .expect((res) => expect(res.body.code).toBe('CUSTOMER_NOT_FOUND'));
    });

    it('answers 400 for a malformed id', async () => {
      await request(app.getHttpServer())
        .get('/customers/42')
        .expect(400)
        .expect((res) => expect(res.body.code).toBe('INVALID_CUSTOMER_ID'));
    });
  });
});

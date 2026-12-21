import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { insertPurchase, truncateAll } from './fixtures/database';
import { IDS } from './fixtures/entities';

describe('Deliveries (e2e)', () => {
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

  describe('GET /deliveries/:id', () => {
    it('returns the delivery', async () => {
      await insertPurchase(dataSource);

      const { body } = await request(app.getHttpServer())
        .get(`/deliveries/${IDS.delivery}`)
        .expect(200);

      expect(body).toMatchObject({
        id: IDS.delivery,
        transactionId: IDS.transaction,
        city: 'Medellín',
        postalCode: '050021',
        status: 'PENDING',
        editable: true,
      });
    });

    it('answers 404 and 400 for missing and malformed ids', async () => {
      await request(app.getHttpServer())
        .get('/deliveries/00000000-0000-4000-8000-000000000000')
        .expect(404)
        .expect((res) => expect(res.body.code).toBe('DELIVERY_NOT_FOUND'));
      await request(app.getHttpServer())
        .get('/deliveries/abc')
        .expect(400)
        .expect((res) => expect(res.body.code).toBe('INVALID_DELIVERY_ID'));
    });
  });

  describe('PATCH /deliveries/:id', () => {
    it('corrects the address while the transaction is pending', async () => {
      await insertPurchase(dataSource);

      const { body } = await request(app.getHttpServer())
        .patch(`/deliveries/${IDS.delivery}`)
        .send({
          address: ' Carrera 7 # 71-21 ',
          city: 'Bogotá',
          postalCode: null,
        })
        .expect(200);

      expect(body).toMatchObject({
        address: 'Carrera 7 # 71-21',
        city: 'Bogotá',
        region: 'Antioquia',
        postalCode: null,
      });
      const [row] = await dataSource.query(
        'SELECT address, city, postal_code FROM deliveries WHERE id = $1',
        [IDS.delivery],
      );
      expect(row).toEqual({
        address: 'Carrera 7 # 71-21',
        city: 'Bogotá',
        postal_code: null,
      });
    });

    it.each(['APPROVED', 'DECLINED'] as const)(
      'answers 409 once the transaction is %s',
      async (status) => {
        await insertPurchase(dataSource, {
          transaction: { status },
          delivery: {
            status: status === 'APPROVED' ? 'ASSIGNED' : 'CANCELLED',
          },
        });

        await request(app.getHttpServer())
          .patch(`/deliveries/${IDS.delivery}`)
          .send({ city: 'Cali' })
          .expect(409)
          .expect((res) => expect(res.body.code).toBe('DELIVERY_NOT_EDITABLE'));
      },
    );

    it('answers 409 when the transaction ended but the delivery was not updated yet', async () => {
      await insertPurchase(dataSource, { transaction: { status: 'APPROVED' } });

      await request(app.getHttpServer())
        .patch(`/deliveries/${IDS.delivery}`)
        .send({ city: 'Cali' })
        .expect(409);
    });

    it.each([
      [{}, ''],
      [{ city: '' }, 'city'],
      [{ status: 'ASSIGNED' }, ''],
      [{ postalCode: '1234567890123' }, 'postalCode'],
    ])('answers 400 for %p', async (payload, field) => {
      await insertPurchase(dataSource);

      const { body } = await request(app.getHttpServer())
        .patch(`/deliveries/${IDS.delivery}`)
        .send(payload)
        .expect(400);

      expect(body).toMatchObject({
        code: 'INVALID_REQUEST',
        errors: expect.arrayContaining([expect.objectContaining({ field })]),
      });
    });

    it('answers 404 for a delivery that does not exist', async () => {
      await request(app.getHttpServer())
        .patch('/deliveries/00000000-0000-4000-8000-000000000000')
        .send({ city: 'Cali' })
        .expect(404);
    });
  });
});

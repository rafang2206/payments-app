import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AppConfig } from '../src/shared/infrastructure/config/app-config.service';
import { configureApp } from '../src/shared/infrastructure/http/configure-app';

describe('HTTP hardening (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    const config = app.get(AppConfig);
    // The e2e environment turns rate limiting off; this suite turns it on.
    // The guard reads the switch on every request.
    jest.spyOn(config, 'rateLimitEnabled', 'get').mockReturnValue(true);
    configureApp(app, config);
    await app.init();
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  it('answers liveness and readiness', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok' });
    await request(app.getHttpServer())
      .get('/ready')
      .expect(200)
      .expect((res) =>
        expect(res.body).toMatchObject({
          status: 'ok',
          info: { database: { status: 'up' } },
        }),
      );
  });

  it('answers unknown routes and malformed JSON with the error shape, without a stack', async () => {
    await request(app.getHttpServer()).get('/nope').expect(404).expect({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Cannot GET /nope',
    });
    const malformed = await request(app.getHttpServer())
      .post('/customers')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);
    expect(malformed.body).toMatchObject({
      statusCode: 400,
      code: 'BAD_REQUEST',
    });
    expect(JSON.stringify(malformed.body)).not.toMatch(/at |stack/i);
  });

  it('documents every route with its request schema', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    const document = body as {
      paths: Record<string, Record<string, { requestBody?: unknown }>>;
    };

    expect(Object.keys(document.paths).sort()).toEqual([
      '/card-encryption-key',
      '/customers',
      '/customers/{id}',
      '/deliveries/{id}',
      '/health',
      '/payment-terms',
      '/products',
      '/products/{id}',
      '/products/{id}/stock',
      '/ready',
      '/transactions',
      '/transactions/quote',
      '/transactions/{id}',
      '/transactions/{id}/payment',
      '/webhooks/payments',
    ]);
    expect(document.paths['/transactions'].post.requestBody).toBeDefined();
    await request(app.getHttpServer()).get('/docs').expect(200);
  });

  it('limits purchases per client to 10 a minute, but not the webhook or the probes', async () => {
    const server = app.getHttpServer();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await request(server).post('/transactions').send({});
      statuses.push(res.status);
    }

    expect(statuses.slice(0, 10).every((status) => status === 400)).toBe(true);
    const limited = await request(server)
      .post('/transactions')
      .send({})
      .expect(429);
    expect(limited.body).toMatchObject({
      statusCode: 429,
      code: 'TOO_MANY_REQUESTS',
    });
    expect(limited.headers['retry-after']).toBeDefined();
    expect(statuses[10]).toBe(429);

    for (let i = 0; i < 15; i++) {
      await request(server).post('/webhooks/payments').send({}).expect(400);
    }
    await request(server).get('/health').expect(200);
  });
});

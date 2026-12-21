import { Body, Controller, Get, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppConfig } from '../config/app-config.service';
import { configureApp } from './configure-app';

@Controller('echo')
class EchoController {
  @Get()
  get() {
    return { ok: true };
  }

  @Post()
  post(@Body() body: unknown) {
    return body;
  }
}

const start = async (trustProxyHops: number) => {
  const moduleRef = await Test.createTestingModule({
    controllers: [EchoController],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app, {
    trustProxyHops,
    corsOrigins: ['http://shop.test'],
  } as AppConfig);
  await app.init();
  return app;
};

describe('configureApp', () => {
  let app: NestExpressApplication;

  afterEach(() => app.close());

  it('sets security headers and hides the framework', async () => {
    app = await start(0);

    const res = await request(app.getHttpServer()).get('/echo').expect(200);

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(app.getHttpAdapter().getInstance().get('trust proxy')).toBe(false);
  });

  it('allows only the configured origins', async () => {
    app = await start(1);

    const allowed = await request(app.getHttpServer())
      .options('/echo')
      .set('Origin', 'http://shop.test')
      .set('Access-Control-Request-Method', 'POST');
    const other = await request(app.getHttpServer())
      .get('/echo')
      .set('Origin', 'http://evil.test');

    expect(allowed.headers['access-control-allow-origin']).toBe(
      'http://shop.test',
    );
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
    expect(app.getHttpAdapter().getInstance().get('trust proxy')).toBe(1);
  });

  it('rejects bodies over the limit', async () => {
    app = await start(0);

    await request(app.getHttpServer())
      .post('/echo')
      .send({ text: 'x'.repeat(1024) })
      .expect(201);
    await request(app.getHttpServer())
      .post('/echo')
      .send({ text: 'x'.repeat(11 * 1024) })
      .expect(413);
  });

  it('serves the OpenAPI document', async () => {
    app = await start(0);

    const res = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);

    expect(res.body).toMatchObject({
      info: { title: 'Payments API', version: '1.0' },
      paths: { '/echo': expect.any(Object) },
    });
  });
});

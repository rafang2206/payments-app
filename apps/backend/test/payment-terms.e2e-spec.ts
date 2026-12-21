import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { FETCH } from '../src/modules/payment-gateway/infrastructure/gateways/gateway-http.client';
import { validEnv } from './fixtures/env';
import { FakeGateway } from './fixtures/fake-gateway';
import { jsonResponse } from './fixtures/payment-gateway';

const merchant = jsonResponse(200, {
  data: {
    id: 1,
    presigned_acceptance: {
      acceptance_token: 'jwt-policy',
      permalink: 'https://gateway.example.test/policy.pdf',
      type: 'END_USER_POLICY',
    },
    presigned_personal_data_auth: {
      acceptance_token: 'jwt-personal-data',
      permalink: 'https://gateway.example.test/personal-data.pdf',
      type: 'PERSONAL_DATA_AUTH',
    },
  },
});

describe('Payment terms and card encryption key (e2e)', () => {
  let app: INestApplication<App>;
  const gateway = new FakeGateway();
  const fetchSpy = jest.fn(gateway.fetch);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(FETCH)
      .useValue(fetchSpy)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    gateway.reset();
    fetchSpy.mockClear();
  });

  afterAll(() => app.close());

  it("returns the gateway's contracts, asked with the public key", async () => {
    gateway.answerReads(merchant);

    await request(app.getHttpServer())
      .get('/payment-terms')
      .expect(200)
      .expect({
        endUserPolicy: {
          token: 'jwt-policy',
          permalink: 'https://gateway.example.test/policy.pdf',
        },
        personalDataAuth: {
          token: 'jwt-personal-data',
          permalink: 'https://gateway.example.test/personal-data.pdf',
        },
      });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${validEnv.PAYMENT_API_URL}/merchants/info`);
    expect(init.headers).toMatchObject({
      'x-merchant-public-key': validEnv.PAYMENT_PUBLIC_KEY,
    });
  });

  it('answers a generic 502 when the gateway fails', async () => {
    gateway.answerReads(jsonResponse(503, { error: { type: 'DOWN' } }));

    await request(app.getHttpServer())
      .get('/payment-terms')
      .expect(502)
      .expect({
        statusCode: 502,
        code: 'PAYMENT_GATEWAY_UNAVAILABLE',
        message: 'An external service is not available',
      });
  });

  it("returns the gateway's card encryption key", async () => {
    const publicKey =
      '-----BEGIN PUBLIC KEY----- MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A -----END PUBLIC KEY-----';
    gateway.answerReads(
      jsonResponse(200, { data: { publicKey }, status: 'OK' }),
    );

    await request(app.getHttpServer())
      .get('/card-encryption-key')
      .expect(200)
      .expect({ publicKey });

    const [url] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${validEnv.PAYMENT_API_URL}/tokens/keys/tokenization`);
  });
});

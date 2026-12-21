import { Logger } from '@nestjs/common';
import { DomainError } from '../../../../shared/domain/domain-error';
import { Result } from '../../../../shared/domain/result';
import { validEnv } from '../../../../../test/fixtures/env';
import { GatewayHttpClient } from './gateway-http.client';
import {
  gatewayConfig,
  jsonResponse,
} from '../../../../../test/fixtures/payment-gateway';

const code = (result: Result<unknown, DomainError>) =>
  result.match({ ok: () => 'ok', fail: (error) => error.code });

describe('GatewayHttpClient', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  const setup = (fetchFn: jest.Mock) =>
    new GatewayHttpClient(gatewayConfig, fetchFn as unknown as typeof fetch);

  it('sends JSON to the base URL, with a timeout, and returns the body', async () => {
    const fetchFn = jest.fn().mockResolvedValue(jsonResponse(201, { data: 1 }));

    const result = await setup(fetchFn).send({
      operation: 'create',
      method: 'POST',
      path: '/transactions',
      headers: { authorization: 'Bearer x' },
      body: { amount: 1 },
    });

    expect(result).toEqual({ ok: true, value: { data: 1 } });
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${validEnv.PAYMENT_API_URL}/transactions`);
    expect(init).toMatchObject({
      method: 'POST',
      body: '{"amount":1}',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: 'Bearer x',
      },
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('sends no body nor content type on a GET', async () => {
    const fetchFn = jest.fn().mockResolvedValue(jsonResponse(200, {}));

    await setup(fetchFn).send({ operation: 'read', method: 'GET', path: '/x' });

    const [, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBeUndefined();
    expect(init.headers).toEqual({ accept: 'application/json' });
  });

  it.each([
    [new DOMException('slow', 'TimeoutError'), 'PAYMENT_GATEWAY_TIMEOUT'],
    [new DOMException('aborted', 'AbortError'), 'PAYMENT_GATEWAY_TIMEOUT'],
    [new TypeError('fetch failed'), 'PAYMENT_GATEWAY_UNAVAILABLE'],
    ['not an error', 'PAYMENT_GATEWAY_UNAVAILABLE'],
  ])('turns the failure %p into %s', async (cause, expected) => {
    const result = await setup(jest.fn().mockRejectedValue(cause)).send({
      operation: 'read',
      method: 'GET',
      path: '/x',
    });

    expect(code(result)).toBe(expected);
    expect(warn).toHaveBeenCalledWith(`read failed: ${expected}`);
  });

  it.each([
    [404, { error: { type: 'NOT_FOUND_ERROR' } }, 'PAYMENT_GATEWAY_NOT_FOUND'],
    [
      422,
      {
        error: {
          type: 'INPUT_VALIDATION_ERROR',
          messages: { reference: ['x'] },
        },
      },
      'PAYMENT_GATEWAY_REJECTED',
    ],
    [
      401,
      { error: { type: 'INVALID_ACCESS_TOKEN' } },
      'PAYMENT_GATEWAY_REJECTED',
    ],
    [503, 'unavailable', 'PAYMENT_GATEWAY_UNAVAILABLE'],
  ])('turns HTTP %i into %s', async (status, body, expected) => {
    const result = await setup(
      jest.fn().mockResolvedValue(jsonResponse(status, body)),
    ).send({ operation: 'create', method: 'POST', path: '/t', body: {} });

    expect(code(result)).toBe(expected);
  });

  it('logs the status, error type and field names, never values or keys', async () => {
    await setup(
      jest.fn().mockResolvedValue(
        jsonResponse(422, {
          error: {
            type: 'INPUT_VALIDATION_ERROR',
            messages: { customer_email: ['ana@example.com is invalid'] },
          },
        }),
      ),
    ).send({
      operation: 'createTransaction',
      method: 'POST',
      path: '/transactions',
      headers: { authorization: `Bearer ${validEnv.PAYMENT_PRIVATE_KEY}` },
      body: { token: 'tok_test_secret' },
    });

    expect(warn).toHaveBeenCalledWith(
      'createTransaction failed: HTTP 422 INPUT_VALIDATION_ERROR (customer_email)',
    );
    const logged = JSON.stringify(warn.mock.calls);
    for (const secret of [
      validEnv.PAYMENT_PRIVATE_KEY,
      'tok_test_secret',
      'ana@example.com',
    ]) {
      expect(logged).not.toContain(secret);
    }
  });

  it('names the HTTP status when the error body has no type', async () => {
    const result = await setup(
      jest.fn().mockResolvedValue(new Response('<html>', { status: 400 })),
    ).send({ operation: 'read', method: 'GET', path: '/x' });

    expect(result).toMatchObject({
      error: { message: expect.stringContaining('HTTP_400') },
    });
    expect(warn).toHaveBeenCalledWith('read failed: HTTP 400 HTTP_400');
  });

  it('fails with PAYMENT_GATEWAY_INVALID_RESPONSE when a success is not JSON', async () => {
    const result = await setup(
      jest.fn().mockResolvedValue(new Response('<html>', { status: 200 })),
    ).send({ operation: 'read', method: 'GET', path: '/x' });

    expect(code(result)).toBe('PAYMENT_GATEWAY_INVALID_RESPONSE');
  });
});

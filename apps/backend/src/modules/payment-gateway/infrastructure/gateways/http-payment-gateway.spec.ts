import { DomainError } from '../../../../shared/domain/domain-error';
import { validEnv } from '../../../../../test/fixtures/env';
import { fail, ok, Result } from '../../../../shared/domain/result';
import { paymentGatewayTimeout } from '../../domain/payment-gateway.errors';
import { CardPaymentRequest } from '../../domain/payment-gateway.port';
import { GatewayHttpClient } from './gateway-http.client';
import { gatewayConfig } from '../../../../../test/fixtures/payment-gateway';
import { HttpPaymentGateway } from './http-payment-gateway';
import { integritySignature } from './integrity-signature';

const contract = (type: string) => ({
  acceptance_token: `jwt-${type}`,
  permalink: `https://payments.example.test/${type}.pdf`,
  type,
});

const gatewayTransaction = (overrides: object = {}) => ({
  data: {
    id: '1234-1610641025-49201',
    reference: 'TX-0001',
    status: 'PENDING',
    status_message: null,
    amount_in_cents: 4490000,
    ...overrides,
  },
});

const request: CardPaymentRequest = {
  reference: 'TX-0001',
  amountInCents: 4490000,
  currency: 'COP',
  customerEmail: 'ana.gomez@example.com',
  cardToken: 'tok_test_1234',
  installments: 2,
  acceptanceToken: 'jwt-END_USER_POLICY',
  personalDataAuthToken: 'jwt-PERSONAL_DATA_AUTH',
};

const setup = () => {
  const http = { send: jest.fn() };
  const gateway = new HttpPaymentGateway(
    http as unknown as GatewayHttpClient,
    gatewayConfig,
  );
  return { http, gateway };
};

const code = (result: Result<unknown, DomainError>) =>
  result.match({ ok: () => 'ok', fail: (error) => error.code });

describe('HttpPaymentGateway', () => {
  describe('getAcceptanceTokens', () => {
    it('reads both contracts with the public key', async () => {
      const { http, gateway } = setup();
      http.send.mockResolvedValue(
        ok({
          data: {
            id: 1,
            presigned_acceptance: contract('END_USER_POLICY'),
            presigned_personal_data_auth: contract('PERSONAL_DATA_AUTH'),
          },
        }),
      );

      await expect(gateway.getAcceptanceTokens()).resolves.toEqual(
        ok({
          endUserPolicy: {
            token: 'jwt-END_USER_POLICY',
            permalink: 'https://payments.example.test/END_USER_POLICY.pdf',
          },
          personalDataAuth: {
            token: 'jwt-PERSONAL_DATA_AUTH',
            permalink: 'https://payments.example.test/PERSONAL_DATA_AUTH.pdf',
          },
        }),
      );
      expect(http.send).toHaveBeenCalledWith({
        operation: 'getAcceptanceTokens',
        method: 'GET',
        path: '/merchants/info',
        headers: { 'x-merchant-public-key': validEnv.PAYMENT_PUBLIC_KEY },
      });
    });

    it('fails with PAYMENT_GATEWAY_INVALID_RESPONSE when a contract is missing', async () => {
      const { http, gateway } = setup();
      http.send.mockResolvedValue(
        ok({ data: { presigned_acceptance: contract('END_USER_POLICY') } }),
      );

      expect(code(await gateway.getAcceptanceTokens())).toBe(
        'PAYMENT_GATEWAY_INVALID_RESPONSE',
      );
    });
  });

  describe('getCardEncryptionKey', () => {
    const pem =
      '-----BEGIN PUBLIC KEY----- MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A -----END PUBLIC KEY-----';

    it('reads the key with the public key', async () => {
      const { http, gateway } = setup();
      http.send.mockResolvedValue(
        ok({ data: { publicKey: pem }, status: 'OK' }),
      );

      await expect(gateway.getCardEncryptionKey()).resolves.toEqual(ok(pem));
      expect(http.send).toHaveBeenCalledWith({
        operation: 'getCardEncryptionKey',
        method: 'GET',
        path: '/tokens/keys/tokenization',
        headers: { authorization: `Bearer ${validEnv.PAYMENT_PUBLIC_KEY}` },
      });
    });

    it.each([
      ['a missing key', { data: {} }],
      ['something that is not a PEM key', { data: { publicKey: 'nope' } }],
    ])(
      'fails with PAYMENT_GATEWAY_INVALID_RESPONSE for %s',
      async (_, body) => {
        const { http, gateway } = setup();
        http.send.mockResolvedValue(ok(body));

        expect(code(await gateway.getCardEncryptionKey())).toBe(
          'PAYMENT_GATEWAY_INVALID_RESPONSE',
        );
      },
    );
  });

  describe('createCardPayment', () => {
    it('sends a signed card transaction with the private key', async () => {
      const { http, gateway } = setup();
      http.send.mockResolvedValue(ok(gatewayTransaction()));

      await expect(gateway.createCardPayment(request)).resolves.toEqual(
        ok({
          id: '1234-1610641025-49201',
          reference: 'TX-0001',
          status: 'PENDING',
          statusMessage: null,
        }),
      );
      expect(http.send).toHaveBeenCalledWith({
        operation: 'createTransaction',
        method: 'POST',
        path: '/transactions',
        headers: { authorization: `Bearer ${validEnv.PAYMENT_PRIVATE_KEY}` },
        body: {
          reference: 'TX-0001',
          amount_in_cents: 4490000,
          currency: 'COP',
          signature: integritySignature(
            request,
            validEnv.PAYMENT_INTEGRITY_SECRET,
          ),
          customer_email: 'ana.gomez@example.com',
          acceptance_token: 'jwt-END_USER_POLICY',
          accept_personal_auth: 'jwt-PERSONAL_DATA_AUTH',
          payment_method: {
            type: 'CARD',
            token: 'tok_test_1234',
            installments: 2,
          },
        },
      });
    });

    it('adds the customer and the shipping address when given', async () => {
      const { http, gateway } = setup();
      http.send.mockResolvedValue(ok(gatewayTransaction()));
      const shippingAddress = {
        address: 'Calle 10 # 43-12',
        city: 'Medellín',
        region: 'Antioquia',
        country: 'CO',
        recipientName: 'Ana Gómez',
        phoneNumber: '3001234567',
      };

      await gateway.createCardPayment({
        ...request,
        customer: { fullName: 'Ana Gómez', phoneNumber: '3001234567' },
        shippingAddress: { ...shippingAddress, postalCode: '050021' },
      });
      await gateway.createCardPayment({
        ...request,
        shippingAddress: { ...shippingAddress, postalCode: null },
      });

      const bodies = http.send.mock.calls.map(
        ([sent]: [{ body: Record<string, unknown> }]) => sent.body,
      );
      expect(bodies[0]).toMatchObject({
        customer_data: { full_name: 'Ana Gómez', phone_number: '3001234567' },
        shipping_address: {
          address_line_1: 'Calle 10 # 43-12',
          city: 'Medellín',
          region: 'Antioquia',
          country: 'CO',
          name: 'Ana Gómez',
          phone_number: '3001234567',
          postal_code: '050021',
        },
      });
      expect(bodies[1]).not.toHaveProperty('customer_data');
      expect(bodies[1].shipping_address).not.toHaveProperty('postal_code');
    });

    it('passes a failure of the call through', async () => {
      const { http, gateway } = setup();
      http.send.mockResolvedValue(fail(paymentGatewayTimeout()));

      expect(code(await gateway.createCardPayment(request))).toBe(
        'PAYMENT_GATEWAY_TIMEOUT',
      );
    });
  });

  describe('findTransaction', () => {
    it.each(['APPROVED', 'DECLINED', 'VOIDED', 'ERROR'])(
      'reads a %s transaction with the private key',
      async (status) => {
        const { http, gateway } = setup();
        http.send.mockResolvedValue(
          ok(gatewayTransaction({ status, status_message: 'Motivo' })),
        );

        await expect(
          gateway.findTransaction('1234-1610641025-49201'),
        ).resolves.toMatchObject(ok({ status, statusMessage: 'Motivo' }));
        expect(http.send).toHaveBeenCalledWith({
          operation: 'findTransaction',
          method: 'GET',
          path: '/transactions/1234-1610641025-49201',
          headers: { authorization: `Bearer ${validEnv.PAYMENT_PRIVATE_KEY}` },
        });
      },
    );

    it('escapes the id in the path', async () => {
      const { http, gateway } = setup();
      http.send.mockResolvedValue(ok(gatewayTransaction()));

      await gateway.findTransaction('../merchants/x');

      expect(http.send).toHaveBeenCalledWith(
        expect.objectContaining({ path: '/transactions/..%2Fmerchants%2Fx' }),
      );
    });

    it('fails with PAYMENT_GATEWAY_INVALID_RESPONSE for an unknown status', async () => {
      const { http, gateway } = setup();
      http.send.mockResolvedValue(ok(gatewayTransaction({ status: 'HELD' })));

      expect(code(await gateway.findTransaction('1'))).toBe(
        'PAYMENT_GATEWAY_INVALID_RESPONSE',
      );
    });
  });
});

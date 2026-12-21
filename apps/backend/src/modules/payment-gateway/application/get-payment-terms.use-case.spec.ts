import { ExternalServiceError } from '../../../shared/domain/domain-error';
import { fail, ok } from '../../../shared/domain/result';
import { PaymentGatewayPort } from '../domain/payment-gateway.port';
import { GetPaymentTermsUseCase } from './get-payment-terms.use-case';

const terms = {
  endUserPolicy: { token: 'jwt-policy', permalink: 'https://x.test/a.pdf' },
  personalDataAuth: { token: 'jwt-data', permalink: 'https://x.test/b.pdf' },
};

const gatewayAnswering = (answer: unknown) => {
  const getAcceptanceTokens = jest.fn().mockResolvedValue(answer);
  const gateway: PaymentGatewayPort = {
    getAcceptanceTokens,
    getCardEncryptionKey: jest.fn(),
    createCardPayment: jest.fn(),
    findTransaction: jest.fn(),
  };
  return { gateway, getAcceptanceTokens };
};

describe('GetPaymentTermsUseCase', () => {
  it("returns the gateway's contracts", async () => {
    const { gateway, getAcceptanceTokens } = gatewayAnswering(ok(terms));

    await expect(
      new GetPaymentTermsUseCase(gateway).execute(),
    ).resolves.toEqual(ok(terms));
    expect(getAcceptanceTokens).toHaveBeenCalledTimes(1);
  });

  it('passes a gateway failure through', async () => {
    const failure = fail(
      new ExternalServiceError('PAYMENT_GATEWAY_UNAVAILABLE', 'down'),
    );

    await expect(
      new GetPaymentTermsUseCase(gatewayAnswering(failure).gateway).execute(),
    ).resolves.toEqual(failure);
  });
});

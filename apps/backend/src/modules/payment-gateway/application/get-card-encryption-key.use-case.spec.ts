import { ExternalServiceError } from '../../../shared/domain/domain-error';
import { fail, ok } from '../../../shared/domain/result';
import { PaymentGatewayPort } from '../domain/payment-gateway.port';
import { GetCardEncryptionKeyUseCase } from './get-card-encryption-key.use-case';

const gatewayAnswering = (answer: unknown) => {
  const getCardEncryptionKey = jest.fn().mockResolvedValue(answer);
  const gateway: PaymentGatewayPort = {
    getAcceptanceTokens: jest.fn(),
    getCardEncryptionKey,
    createCardPayment: jest.fn(),
    findTransaction: jest.fn(),
  };
  return { gateway, getCardEncryptionKey };
};

describe('GetCardEncryptionKeyUseCase', () => {
  it("returns the gateway's key", async () => {
    const { gateway, getCardEncryptionKey } = gatewayAnswering(ok('PEM'));

    await expect(
      new GetCardEncryptionKeyUseCase(gateway).execute(),
    ).resolves.toEqual(ok('PEM'));
    expect(getCardEncryptionKey).toHaveBeenCalledTimes(1);
  });

  it('passes a gateway failure through', async () => {
    const failure = fail(
      new ExternalServiceError('PAYMENT_GATEWAY_UNAVAILABLE', 'down'),
    );

    await expect(
      new GetCardEncryptionKeyUseCase(
        gatewayAnswering(failure).gateway,
      ).execute(),
    ).resolves.toEqual(failure);
  });
});

import { HttpException, HttpStatus } from '@nestjs/common';
import { ExternalServiceError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { GetCardEncryptionKeyUseCase } from '../../application/get-card-encryption-key.use-case';
import {
  CardEncryptionKeyController,
  CardEncryptionKeyResponse,
} from './card-encryption-key.controller';

const setup = () => {
  const getKey = { execute: jest.fn() };
  const controller = new CardEncryptionKeyController(
    getKey as unknown as GetCardEncryptionKeyUseCase,
  );
  return { controller, getKey };
};

describe('CardEncryptionKeyController', () => {
  it('returns the public key', async () => {
    const { controller, getKey } = setup();
    getKey.execute.mockResolvedValue(ok('PEM'));

    const response = await controller.find();

    expect(response).toBeInstanceOf(CardEncryptionKeyResponse);
    expect(response).toEqual({ publicKey: 'PEM' });
  });

  it('answers 502 when the gateway fails', async () => {
    const { controller, getKey } = setup();
    getKey.execute.mockResolvedValue(
      fail(new ExternalServiceError('PAYMENT_GATEWAY_UNAVAILABLE', 'down')),
    );

    const error = await controller.find().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(HttpStatus.BAD_GATEWAY);
  });
});

import { HttpException, HttpStatus } from '@nestjs/common';
import { ExternalServiceError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { GetPaymentTermsUseCase } from '../../application/get-payment-terms.use-case';
import { PaymentTermsController } from './payment-terms.controller';
import { PaymentTermsResponse } from './payment-terms.response';

const setup = () => {
  const getPaymentTerms = { execute: jest.fn() };
  const controller = new PaymentTermsController(
    getPaymentTerms as unknown as GetPaymentTermsUseCase,
  );
  return { controller, getPaymentTerms };
};

describe('PaymentTermsController', () => {
  it('returns the token and link of each contract', async () => {
    const { controller, getPaymentTerms } = setup();
    getPaymentTerms.execute.mockResolvedValue(
      ok({
        endUserPolicy: {
          token: 'jwt-policy',
          permalink: 'https://x.test/a.pdf',
        },
        personalDataAuth: {
          token: 'jwt-data',
          permalink: 'https://x.test/b.pdf',
        },
      }),
    );

    const response = await controller.find();

    expect(response).toBeInstanceOf(PaymentTermsResponse);
    expect(response).toEqual({
      endUserPolicy: { token: 'jwt-policy', permalink: 'https://x.test/a.pdf' },
      personalDataAuth: {
        token: 'jwt-data',
        permalink: 'https://x.test/b.pdf',
      },
    });
  });

  it('answers 502 when the gateway fails', async () => {
    const { controller, getPaymentTerms } = setup();
    getPaymentTerms.execute.mockResolvedValue(
      fail(new ExternalServiceError('PAYMENT_GATEWAY_UNAVAILABLE', 'down')),
    );

    const error = await controller.find().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(HttpStatus.BAD_GATEWAY);
  });
});

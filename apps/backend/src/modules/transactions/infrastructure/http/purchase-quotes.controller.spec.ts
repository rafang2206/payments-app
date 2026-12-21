import { HttpException, HttpStatus } from '@nestjs/common';
import { IDS } from '../../../../../test/fixtures/entities';
import { ConflictError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { QuotePurchaseUseCase } from '../../application/quote-purchase.use-case';
import { PurchaseQuotesController } from './purchase-quotes.controller';
import { PurchaseQuoteResponse } from './transaction.response';

const amounts = {
  productAmountInCents: 2_000_000,
  baseFeeInCents: 300_000,
  deliveryFeeInCents: 1_000_000,
  totalInCents: 3_300_000,
};

const setup = () => {
  const quotePurchase = { execute: jest.fn() };
  const controller = new PurchaseQuotesController(
    quotePurchase as unknown as QuotePurchaseUseCase,
  );
  return { controller, quotePurchase };
};

describe('PurchaseQuotesController', () => {
  it('returns the amounts in COP', async () => {
    const { controller, quotePurchase } = setup();
    quotePurchase.execute.mockResolvedValue(
      ok({
        productId: IDS.product,
        quantity: 2,
        unitPriceInCents: 1_000_000,
        amounts,
      }),
    );

    const response = await controller.quote({
      productId: IDS.product,
      quantity: 2,
    });

    expect(response).toBeInstanceOf(PurchaseQuoteResponse);
    expect(response).toEqual({
      productId: IDS.product,
      quantity: 2,
      currency: 'COP',
      unitPriceInCents: 1_000_000,
      amounts,
    });
    expect(quotePurchase.execute).toHaveBeenCalledWith({
      productId: IDS.product,
      quantity: 2,
    });
  });

  it('answers 409 when there is not enough stock', async () => {
    const { controller, quotePurchase } = setup();
    quotePurchase.execute.mockResolvedValue(
      fail(new ConflictError('INSUFFICIENT_STOCK', 'not enough')),
    );

    const error = await controller
      .quote({ productId: IDS.product, quantity: 2 })
      .catch((e: unknown) => e);

    expect((error as HttpException).getStatus()).toBe(HttpStatus.CONFLICT);
  });
});

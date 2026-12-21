import { productProps } from '../../../../test/fixtures/entities';
import {
  DomainError,
  UnexpectedError,
} from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { Product } from '../../products/domain/product';
import { ProductRepository } from '../../products/domain/product.repository';
import { QuotePurchaseUseCase } from './quote-purchase.use-case';

const settings = {
  fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
  reservationTtlMinutes: 15,
};
const product = Product.restore(
  productProps({ priceInCents: 1_000_000, stock: 5, reservedStock: 2 }),
);

const setup = (found: Result<Product | null, DomainError> = ok(product)) => {
  const findById = jest.fn().mockResolvedValue(found);
  const products = { findById } as unknown as ProductRepository;
  return { useCase: new QuotePurchaseUseCase(products, settings), findById };
};

const code = (result: Result<unknown, DomainError>) =>
  result.match({ ok: () => 'ok', fail: (error) => error.code });

describe('QuotePurchaseUseCase', () => {
  it('computes the amounts on the server, reserving nothing', async () => {
    const { useCase, findById } = setup();

    await expect(
      useCase.execute({ productId: product.id, quantity: 3 }),
    ).resolves.toEqual(
      ok({
        productId: product.id,
        quantity: 3,
        unitPriceInCents: 1_000_000,
        amounts: {
          productAmountInCents: 3_000_000,
          baseFeeInCents: 300_000,
          deliveryFeeInCents: 1_000_000,
          totalInCents: 4_300_000,
        },
      }),
    );
    expect(findById).toHaveBeenCalledWith(product.id);
  });

  it('fails with INSUFFICIENT_STOCK when not enough units are available', async () => {
    const { useCase } = setup();

    expect(
      code(await useCase.execute({ productId: product.id, quantity: 4 })),
    ).toBe('INSUFFICIENT_STOCK');
  });

  it('fails with PRODUCT_NOT_FOUND when there is none', async () => {
    const { useCase } = setup(ok(null));

    expect(
      code(await useCase.execute({ productId: product.id, quantity: 1 })),
    ).toBe('PRODUCT_NOT_FOUND');
  });

  it('rejects a quantity that is not a positive integer', async () => {
    const { useCase } = setup();

    expect(
      code(await useCase.execute({ productId: product.id, quantity: 0 })),
    ).toBe('INVALID_QUANTITY');
  });

  it('passes a storage failure through', async () => {
    const failure = fail(new UnexpectedError());
    const { useCase } = setup(failure);

    await expect(
      useCase.execute({ productId: product.id, quantity: 1 }),
    ).resolves.toEqual(failure);
  });
});

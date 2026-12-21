import { productProps } from '../../../../test/fixtures/entities';
import {
  NotFoundError,
  UnexpectedError,
} from '../../../shared/domain/domain-error';
import { fail, ok } from '../../../shared/domain/result';
import { Product } from '../domain/product';
import { productStock } from '../domain/product-stock';
import { ProductRepository } from '../domain/product.repository';
import { GetProductStockUseCase } from './get-product-stock.use-case';
import { GetProductUseCase } from './get-product.use-case';
import { ListProductsUseCase } from './list-products.use-case';

const ID = productProps().id;
const product = Product.restore(productProps());

const repository = (
  overrides: Partial<jest.Mocked<ProductRepository>> = {},
): jest.Mocked<ProductRepository> => ({
  findAll: jest.fn(),
  findById: jest.fn(),
  findStockById: jest.fn(),
  ...overrides,
});

const storageFailure = fail(new UnexpectedError());

describe('ListProductsUseCase', () => {
  it('returns every product', async () => {
    const products = repository({
      findAll: jest.fn().mockResolvedValue(ok([product])),
    });

    await expect(new ListProductsUseCase(products).execute()).resolves.toEqual(
      ok([product]),
    );
  });

  it('passes a storage failure through', async () => {
    const products = repository({
      findAll: jest.fn().mockResolvedValue(storageFailure),
    });

    await expect(new ListProductsUseCase(products).execute()).resolves.toEqual(
      storageFailure,
    );
  });
});

describe('GetProductUseCase', () => {
  it('returns the product', async () => {
    const findById = jest.fn().mockResolvedValue(ok(product));

    await expect(
      new GetProductUseCase(repository({ findById })).execute(ID),
    ).resolves.toEqual(ok(product));
    expect(findById).toHaveBeenCalledWith(ID);
  });

  it('fails with PRODUCT_NOT_FOUND when there is none', async () => {
    const products = repository({
      findById: jest.fn().mockResolvedValue(ok(null)),
    });

    const result = await new GetProductUseCase(products).execute(ID);

    expect(result).toEqual(
      fail(
        new NotFoundError('PRODUCT_NOT_FOUND', `Product ${ID} does not exist`),
      ),
    );
  });

  it('passes a storage failure through', async () => {
    const products = repository({
      findById: jest.fn().mockResolvedValue(storageFailure),
    });

    await expect(new GetProductUseCase(products).execute(ID)).resolves.toEqual(
      storageFailure,
    );
  });
});

describe('GetProductStockUseCase', () => {
  it('returns the stock figures', async () => {
    const stock = productStock(ID, 10, 3);
    const products = repository({
      findStockById: jest.fn().mockResolvedValue(ok(stock)),
    });

    await expect(
      new GetProductStockUseCase(products).execute(ID),
    ).resolves.toEqual(
      ok({ productId: ID, stock: 10, reservedStock: 3, availableStock: 7 }),
    );
  });

  it('fails with PRODUCT_NOT_FOUND when there is none', async () => {
    const products = repository({
      findStockById: jest.fn().mockResolvedValue(ok(null)),
    });

    const result = await new GetProductStockUseCase(products).execute(ID);

    expect(result.match({ ok: () => '', fail: (e) => e.code })).toBe(
      'PRODUCT_NOT_FOUND',
    );
  });

  it('passes a storage failure through', async () => {
    const products = repository({
      findStockById: jest.fn().mockResolvedValue(storageFailure),
    });

    await expect(
      new GetProductStockUseCase(products).execute(ID),
    ).resolves.toEqual(storageFailure);
  });
});

import { HttpException, HttpStatus } from '@nestjs/common';
import { productProps } from '../../../../../test/fixtures/entities';
import {
  NotFoundError,
  UnexpectedError,
} from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { GetProductStockUseCase } from '../../application/get-product-stock.use-case';
import { GetProductUseCase } from '../../application/get-product.use-case';
import { ListProductsUseCase } from '../../application/list-products.use-case';
import { Product } from '../../domain/product';
import { productStock } from '../../domain/product-stock';
import { ProductsController } from './products.controller';

const product = Product.restore(productProps({ stock: 10, reservedStock: 4 }));
const ID = product.id;

const setup = () => {
  const listProducts = { execute: jest.fn() };
  const getProduct = { execute: jest.fn() };
  const getProductStock = { execute: jest.fn() };
  const controller = new ProductsController(
    listProducts as unknown as ListProductsUseCase,
    getProduct as unknown as GetProductUseCase,
    getProductStock as unknown as GetProductStockUseCase,
  );
  return { controller, listProducts, getProduct, getProductStock };
};

const expectedResponse = {
  id: ID,
  name: product.name,
  description: product.description,
  priceInCents: product.priceInCents,
  currency: 'COP',
  stock: 10,
  reservedStock: 4,
  availableStock: 6,
  imageUrl: product.imageUrl,
};

describe('ProductsController', () => {
  it('lists the products with their available stock', async () => {
    const { controller, listProducts } = setup();
    listProducts.execute.mockResolvedValue(ok([product]));

    await expect(controller.list()).resolves.toEqual([expectedResponse]);
  });

  it('returns one product', async () => {
    const { controller, getProduct } = setup();
    getProduct.execute.mockResolvedValue(ok(product));

    await expect(controller.findOne(ID)).resolves.toEqual(expectedResponse);
    expect(getProduct.execute).toHaveBeenCalledWith(ID);
  });

  it('returns the stock of one product', async () => {
    const { controller, getProductStock } = setup();
    getProductStock.execute.mockResolvedValue(ok(productStock(ID, 10, 4)));

    await expect(controller.findStock(ID)).resolves.toEqual({
      productId: ID,
      stock: 10,
      reservedStock: 4,
      availableStock: 6,
    });
  });

  it('answers 404 for a product that does not exist', async () => {
    const { controller, getProduct, getProductStock } = setup();
    const notFound = fail(new NotFoundError('PRODUCT_NOT_FOUND', 'Not found'));
    getProduct.execute.mockResolvedValue(notFound);
    getProductStock.execute.mockResolvedValue(notFound);

    for (const call of [controller.findOne(ID), controller.findStock(ID)]) {
      await expect(call).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
      });
    }
  });

  it('answers 500 without details when the storage fails', async () => {
    const { controller, listProducts } = setup();
    listProducts.execute.mockResolvedValue(
      fail(new UnexpectedError('db down')),
    );

    const error = await controller.list().catch((e: HttpException) => e);

    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getResponse()).toEqual({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'UNEXPECTED_ERROR',
      message: 'An unexpected error occurred',
    });
  });
});

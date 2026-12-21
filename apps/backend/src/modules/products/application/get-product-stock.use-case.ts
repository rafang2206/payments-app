import { DomainError } from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { ProductStock } from '../domain/product-stock';
import { productNotFound } from '../domain/product.errors';
import { ProductRepository } from '../domain/product.repository';

/**
 * The current stock of one product, or `PRODUCT_NOT_FOUND`. A light query that
 * the product screen can repeat to keep the available units up to date.
 */
export class GetProductStockUseCase {
  constructor(private readonly products: ProductRepository) {}

  async execute(id: string): Promise<Result<ProductStock, DomainError>> {
    const found = await this.products.findStockById(id);
    return found.flatMap((stock) =>
      stock ? ok(stock) : fail(productNotFound(id)),
    );
  }
}

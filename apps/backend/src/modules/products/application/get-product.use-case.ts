import { DomainError } from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { Product } from '../domain/product';
import { productNotFound } from '../domain/product.errors';
import { ProductRepository } from '../domain/product.repository';

/** One product, or `PRODUCT_NOT_FOUND`. */
export class GetProductUseCase {
  constructor(private readonly products: ProductRepository) {}

  async execute(id: string): Promise<Result<Product, DomainError>> {
    const found = await this.products.findById(id);
    return found.flatMap((product) =>
      product ? ok(product) : fail(productNotFound(id)),
    );
  }
}

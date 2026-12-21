import { DomainError } from '../../../shared/domain/domain-error';
import { Result } from '../../../shared/domain/result';
import { Product } from '../domain/product';
import { ProductRepository } from '../domain/product.repository';

/** The catalogue: every product with its available stock. */
export class ListProductsUseCase {
  constructor(private readonly products: ProductRepository) {}

  execute(): Promise<Result<Product[], DomainError>> {
    return this.products.findAll();
  }
}

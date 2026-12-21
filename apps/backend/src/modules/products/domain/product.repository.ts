import { UnexpectedError } from '../../../shared/domain/domain-error';
import { Result } from '../../../shared/domain/result';
import { Product } from './product';
import { ProductStock } from './product-stock';

/** Injection token of the `ProductRepository` port. */
export const PRODUCT_REPOSITORY = Symbol('ProductRepository');

/**
 * Port to read products. A missing product is `null` on the success track:
 * whether that is an error is the use case's decision. Failures of the
 * storage itself come back as `UnexpectedError`.
 */
export interface ProductRepository {
  /** Every product, ordered by name. */
  findAll(): Promise<Result<Product[], UnexpectedError>>;
  findById(id: string): Promise<Result<Product | null, UnexpectedError>>;
  /** Reads only the stock columns, for frequent refreshes. */
  findStockById(
    id: string,
  ): Promise<Result<ProductStock | null, UnexpectedError>>;
}

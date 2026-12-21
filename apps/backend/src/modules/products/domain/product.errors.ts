import { NotFoundError } from '../../../shared/domain/domain-error';

export function productNotFound(id: string): NotFoundError {
  return new NotFoundError('PRODUCT_NOT_FOUND', `Product ${id} does not exist`);
}

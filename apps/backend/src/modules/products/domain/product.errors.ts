import {
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain-error';

export function productNotFound(id: string): NotFoundError {
  return new NotFoundError('PRODUCT_NOT_FOUND', `Product ${id} does not exist`);
}

export function insufficientStock(id: string): ConflictError {
  return new ConflictError(
    'INSUFFICIENT_STOCK',
    `Product ${id} does not have enough available units`,
  );
}

import { NotFoundError } from '../../../shared/domain/domain-error';

export function customerNotFound(id: string): NotFoundError {
  return new NotFoundError(
    'CUSTOMER_NOT_FOUND',
    `Customer ${id} does not exist`,
  );
}

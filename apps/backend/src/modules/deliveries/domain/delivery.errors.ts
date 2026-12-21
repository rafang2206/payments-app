import {
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain-error';

export function deliveryNotFound(id: string): NotFoundError {
  return new NotFoundError(
    'DELIVERY_NOT_FOUND',
    `Delivery ${id} does not exist`,
  );
}

export function deliveryNotEditable(id: string): ConflictError {
  return new ConflictError(
    'DELIVERY_NOT_EDITABLE',
    `Delivery ${id} can only change while its transaction is pending`,
  );
}

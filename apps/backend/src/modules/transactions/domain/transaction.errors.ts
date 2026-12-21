import {
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain-error';

export function transactionNotFound(id: string): NotFoundError {
  return new NotFoundError(
    'TRANSACTION_NOT_FOUND',
    `Transaction ${id} does not exist`,
  );
}

export function transactionAlreadyProcessed(id: string): ConflictError {
  return new ConflictError(
    'TRANSACTION_ALREADY_PROCESSED',
    `The payment of transaction ${id} was already sent or finished`,
  );
}

export function reservationExpired(id: string): ConflictError {
  return new ConflictError(
    'RESERVATION_EXPIRED',
    `The units of transaction ${id} are no longer reserved; start a new purchase`,
  );
}

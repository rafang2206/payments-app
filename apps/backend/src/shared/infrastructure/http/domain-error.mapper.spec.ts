import { HttpException, HttpStatus } from '@nestjs/common';
import {
  BusinessRuleError,
  ConflictError,
  DomainError,
  ExternalServiceError,
  NotFoundError,
  UnexpectedError,
  ValidationError,
} from '../../domain/domain-error';
import { fail, ok } from '../../domain/result';
import { toHttpException, unwrapOrThrow } from './domain-error.mapper';

describe('toHttpException', () => {
  it.each<[DomainError, HttpStatus]>([
    [new ValidationError('INVALID_QUANTITY', 'm'), HttpStatus.BAD_REQUEST],
    [new NotFoundError('PRODUCT_NOT_FOUND', 'm'), HttpStatus.NOT_FOUND],
    [new ConflictError('DUPLICATED_REFERENCE', 'm'), HttpStatus.CONFLICT],
    [
      new BusinessRuleError('INSUFFICIENT_STOCK', 'm'),
      HttpStatus.UNPROCESSABLE_ENTITY,
    ],
    [new ExternalServiceError('GATEWAY_ERROR', 'm'), HttpStatus.BAD_GATEWAY],
    [new UnexpectedError(), HttpStatus.INTERNAL_SERVER_ERROR],
  ])('maps %p to status %i', (error, status) => {
    const exception = toHttpException(error);

    expect(exception).toBeInstanceOf(HttpException);
    expect(exception.getStatus()).toBe(status);
    expect(exception.getResponse()).toMatchObject({
      statusCode: status,
      code: error.code,
    });
  });

  it('keeps the message of client errors', () => {
    const error = new BusinessRuleError(
      'INSUFFICIENT_STOCK',
      'Only 2 units are available',
    );

    expect(toHttpException(error).getResponse()).toEqual({
      statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      code: 'INSUFFICIENT_STOCK',
      message: 'Only 2 units are available',
    });
  });

  it('hides the message of external and unexpected errors', () => {
    const gateway = toHttpException(
      new ExternalServiceError('GATEWAY_ERROR', 'POST /v1/x returned 401'),
    );
    const unexpected = toHttpException(
      new UnexpectedError('relation "products" does not exist'),
    );

    expect(gateway.getResponse()).toEqual({
      statusCode: HttpStatus.BAD_GATEWAY,
      code: 'GATEWAY_ERROR',
      message: 'An external service is not available',
    });
    expect(unexpected.getResponse()).toEqual({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'UNEXPECTED_ERROR',
      message: 'An unexpected error occurred',
    });
  });
});

describe('unwrapOrThrow', () => {
  it('returns the value of a success', () => {
    expect(unwrapOrThrow(ok({ id: 'p-1' }))).toEqual({ id: 'p-1' });
  });

  it('throws the HTTP exception of a failure', () => {
    const result = fail(new NotFoundError('PRODUCT_NOT_FOUND', 'Not found'));

    expect(() => unwrapOrThrow(result)).toThrow(
      expect.objectContaining({ status: HttpStatus.NOT_FOUND }),
    );
  });
});

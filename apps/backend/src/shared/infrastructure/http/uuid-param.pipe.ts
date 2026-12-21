import { ParseUUIDPipe } from '@nestjs/common';
import { ValidationError } from '../../domain/domain-error';
import { toHttpException } from './domain-error.mapper';

/**
 * Validates a UUID route parameter. A malformed id answers 400 with the same
 * `{ statusCode, code, message }` body as every domain error, and never
 * reaches the use case or the database.
 *
 * ```ts
 * @Get(':id')
 * find(@Param('id', uuidParam('INVALID_PRODUCT_ID')) id: string) {}
 * ```
 */
export function uuidParam(code: string): ParseUUIDPipe {
  return new ParseUUIDPipe({
    exceptionFactory: () =>
      toHttpException(new ValidationError(code, 'The id must be a UUID')),
  });
}

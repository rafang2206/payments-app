import {
  HttpException,
  HttpStatus,
  StandardSchemaValidationPipe,
  StandardSchemaValidationPipeOptions,
} from '@nestjs/common';
import { ErrorResponseBody } from './domain-error.mapper';

type Issue = Parameters<
  NonNullable<StandardSchemaValidationPipeOptions['exceptionFactory']>
>[0][number];

export interface FieldError {
  /** Dotted path of the field, such as `email` or `items.0.quantity`. */
  field: string;
  message: string;
}

export interface ValidationErrorResponseBody extends ErrorResponseBody {
  errors: FieldError[];
}

const fieldOf = (issue: Issue): string =>
  (issue.path ?? [])
    .map((segment) =>
      typeof segment === 'object' ? String(segment.key) : String(segment),
    )
    .join('.');

/** Builds the 400 answer for a request that fails its schema. */
export function invalidRequest(issues: readonly Issue[]): HttpException {
  const body: ValidationErrorResponseBody = {
    statusCode: HttpStatus.BAD_REQUEST,
    code: 'INVALID_REQUEST',
    message: 'The request is not valid',
    errors: issues.map((issue) => ({
      field: fieldOf(issue),
      message: issue.message,
    })),
  };
  return new HttpException(body, HttpStatus.BAD_REQUEST);
}

/**
 * Validates every parameter that declares a Zod schema
 * (`@Body({ schema })`, `@Query({ schema })`, `@Param('id', { schema })`) and
 * hands the handler the schema's output. Bound globally in `AppModule`.
 */
export function requestValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({ exceptionFactory: invalidRequest });
}

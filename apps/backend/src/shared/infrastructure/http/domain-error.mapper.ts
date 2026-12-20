import { HttpException, HttpStatus } from '@nestjs/common';
import { DomainError, DomainErrorKind } from '../../domain/domain-error';
import { Result } from '../../domain/result';

const STATUS_BY_KIND: Record<DomainErrorKind, HttpStatus> = {
  [DomainErrorKind.Validation]: HttpStatus.BAD_REQUEST,
  [DomainErrorKind.NotFound]: HttpStatus.NOT_FOUND,
  [DomainErrorKind.Conflict]: HttpStatus.CONFLICT,
  [DomainErrorKind.BusinessRule]: HttpStatus.UNPROCESSABLE_ENTITY,
  [DomainErrorKind.ExternalService]: HttpStatus.BAD_GATEWAY,
  [DomainErrorKind.Unexpected]: HttpStatus.INTERNAL_SERVER_ERROR,
};

/**
 * Kinds whose message may describe internals (a gateway response, a database
 * failure). Clients get a generic message instead; the code still says what
 * went wrong.
 */
const HIDDEN_MESSAGE_KINDS: ReadonlySet<DomainErrorKind> = new Set([
  DomainErrorKind.ExternalService,
  DomainErrorKind.Unexpected,
]);

const GENERIC_MESSAGES: Partial<Record<DomainErrorKind, string>> = {
  [DomainErrorKind.ExternalService]: 'An external service is not available',
  [DomainErrorKind.Unexpected]: 'An unexpected error occurred',
};

export interface ErrorResponseBody {
  statusCode: HttpStatus;
  code: string;
  message: string;
}

/** Translates a domain error into the HTTP exception Nest sends to the client. */
export function toHttpException(error: DomainError): HttpException {
  const statusCode = STATUS_BY_KIND[error.kind];
  const body: ErrorResponseBody = {
    statusCode,
    code: error.code,
    message: HIDDEN_MESSAGE_KINDS.has(error.kind)
      ? (GENERIC_MESSAGES[error.kind] as string)
      : error.message,
  };
  return new HttpException(body, statusCode);
}

/**
 * Leaves the railway at the HTTP edge: returns the value of a success, or
 * throws the HTTP exception for a failure so that Nest answers with its
 * status. Controllers use it as their only translation step:
 *
 * ```ts
 * return unwrapOrThrow(await this.getProduct.execute(id));
 * ```
 */
export function unwrapOrThrow<T>(result: Result<T, DomainError>): T {
  return result.match({
    ok: (value) => value,
    fail: (error) => {
      throw toHttpException(error);
    },
  });
}

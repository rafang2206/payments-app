/**
 * The kinds of failure a use case can report. Each kind maps to one HTTP
 * status in the infrastructure layer; the domain itself knows nothing of HTTP.
 */
export const DomainErrorKind = {
  /** The input breaks a rule of shape or range (a negative quantity). */
  Validation: 'VALIDATION',
  /** The requested resource does not exist. */
  NotFound: 'NOT_FOUND',
  /** The request clashes with the current state (a duplicated reference). */
  Conflict: 'CONFLICT',
  /** The input is valid but a business rule forbids it (not enough stock). */
  BusinessRule: 'BUSINESS_RULE',
  /** An external service, such as the payment gateway, failed or refused. */
  ExternalService: 'EXTERNAL_SERVICE',
  /** Something that should never happen, such as a database outage. */
  Unexpected: 'UNEXPECTED',
} as const;

export type DomainErrorKind =
  (typeof DomainErrorKind)[keyof typeof DomainErrorKind];

/**
 * A business failure carried on the failure track of a `Result`. It is a value,
 * not an `Error`: it is returned, never thrown, and has no stack trace.
 *
 * `code` is a stable identifier in UPPER_SNAKE_CASE that clients can rely on
 * (`PRODUCT_NOT_FOUND`); `message` is a human-readable explanation.
 */
export abstract class DomainError {
  abstract readonly kind: DomainErrorKind;

  constructor(
    readonly code: string,
    readonly message: string,
  ) {}
}

export class ValidationError extends DomainError {
  readonly kind = DomainErrorKind.Validation;
}

export class NotFoundError extends DomainError {
  readonly kind = DomainErrorKind.NotFound;
}

export class ConflictError extends DomainError {
  readonly kind = DomainErrorKind.Conflict;
}

export class BusinessRuleError extends DomainError {
  readonly kind = DomainErrorKind.BusinessRule;
}

export class ExternalServiceError extends DomainError {
  readonly kind = DomainErrorKind.ExternalService;
}

export class UnexpectedError extends DomainError {
  readonly kind = DomainErrorKind.Unexpected;

  constructor(message = 'An unexpected error occurred') {
    super('UNEXPECTED_ERROR', message);
  }
}

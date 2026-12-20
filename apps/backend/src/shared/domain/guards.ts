import { ValidationError } from './domain-error';
import { fail, ok, Result } from './result';

/**
 * Small checks that entities combine to validate their invariants. Each one
 * returns the (normalised) value or a `ValidationError` whose code names the
 * field, such as `INVALID_QUANTITY`.
 */

const codeFor = (field: string) =>
  `INVALID_${field.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase()}`;

export function nonEmptyText(
  field: string,
  value: string,
  maxLength: number,
): Result<string, ValidationError> {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    return fail(
      new ValidationError(
        codeFor(field),
        `${field} must have between 1 and ${maxLength} characters`,
      ),
    );
  }
  return ok(trimmed);
}

export function positiveInteger(
  field: string,
  value: number,
): Result<number, ValidationError> {
  return Number.isSafeInteger(value) && value > 0
    ? ok(value)
    : fail(
        new ValidationError(
          codeFor(field),
          `${field} must be a positive integer`,
        ),
      );
}

export function nonNegativeInteger(
  field: string,
  value: number,
): Result<number, ValidationError> {
  return Number.isSafeInteger(value) && value >= 0
    ? ok(value)
    : fail(
        new ValidationError(
          codeFor(field),
          `${field} must be a non-negative integer`,
        ),
      );
}

// A pragmatic check: one "@", no spaces, and a dot in the domain. Full RFC 5322
// validation belongs to the HTTP DTOs; the domain only rejects nonsense.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function email(value: string): Result<string, ValidationError> {
  const normalised = value.trim().toLowerCase();
  return EMAIL_PATTERN.test(normalised) && normalised.length <= 254
    ? ok(normalised)
    : fail(new ValidationError('INVALID_EMAIL', 'email is not valid'));
}

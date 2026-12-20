import {
  BusinessRuleError,
  ConflictError,
  DomainErrorKind,
  ExternalServiceError,
  NotFoundError,
  UnexpectedError,
  ValidationError,
} from './domain-error';

describe('DomainError', () => {
  it.each([
    [ValidationError, DomainErrorKind.Validation],
    [NotFoundError, DomainErrorKind.NotFound],
    [ConflictError, DomainErrorKind.Conflict],
    [BusinessRuleError, DomainErrorKind.BusinessRule],
    [ExternalServiceError, DomainErrorKind.ExternalService],
  ])('%p has the kind %s', (ErrorClass, kind) => {
    const error = new ErrorClass('SOME_CODE', 'Some message');

    expect(error).toMatchObject({
      kind,
      code: 'SOME_CODE',
      message: 'Some message',
    });
  });

  it('is a value, not a thrown Error', () => {
    expect(new NotFoundError('X', 'y')).not.toBeInstanceOf(Error);
  });

  it('gives UnexpectedError a fixed code and a default message', () => {
    expect(new UnexpectedError()).toMatchObject({
      kind: DomainErrorKind.Unexpected,
      code: 'UNEXPECTED_ERROR',
      message: 'An unexpected error occurred',
    });
    expect(new UnexpectedError('Database down').message).toBe('Database down');
  });
});

import { ValidationError } from '../../../shared/domain/domain-error';
import { email, nonEmptyText } from '../../../shared/domain/guards';
import { combine, fail, ok, Result } from '../../../shared/domain/result';

export interface CustomerProps {
  id: string;
  fullName: string;
  /** Unique; stored trimmed and in lower case. */
  email: string;
  /** Digits with an optional leading `+`, without spaces. */
  phone: string;
  createdAt: Date;
  updatedAt: Date;
}

// 7 to 15 digits (E.164 allows at most 15), with an optional leading "+".
const PHONE_PATTERN = /^\+?\d{7,15}$/;

function phone(value: string): Result<string, ValidationError> {
  const normalised = value.replace(/[\s-]/g, '');
  return PHONE_PATTERN.test(normalised)
    ? ok(normalised)
    : fail(new ValidationError('INVALID_PHONE', 'phone is not valid'));
}

/** The person who buys and receives the product. */
export class Customer {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  private constructor(props: CustomerProps) {
    this.id = props.id;
    this.fullName = props.fullName;
    this.email = props.email;
    this.phone = props.phone;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  /** Builds a customer, checking and normalising every field. */
  static create(props: CustomerProps): Result<Customer, ValidationError> {
    return combine([
      nonEmptyText('fullName', props.fullName, 120),
      email(props.email),
      phone(props.phone),
    ] as const).map(
      ([fullName, normalisedEmail, normalisedPhone]) =>
        new Customer({
          ...props,
          fullName,
          email: normalisedEmail,
          phone: normalisedPhone,
        }),
    );
  }

  /** Rebuilds a customer that was already valid when it was stored. */
  static restore(props: CustomerProps): Customer {
    return new Customer(props);
  }
}

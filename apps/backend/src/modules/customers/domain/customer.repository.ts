import { UnexpectedError } from '../../../shared/domain/domain-error';
import { Result } from '../../../shared/domain/result';
import { Customer } from './customer';

/** Injection token of the `CustomerRepository` port. */
export const CUSTOMER_REPOSITORY = Symbol('CustomerRepository');

export interface UpsertedCustomer {
  customer: Customer;
  /** `true` if the customer is new, `false` if an existing one was updated. */
  created: boolean;
}

export interface CustomerRepository {
  findById(id: string): Promise<Result<Customer | null, UnexpectedError>>;
  /**
   * Saves the customer, or, if one with the same email already exists,
   * updates its name and phone and keeps its id. Atomic: two concurrent
   * calls with one email never create two customers.
   */
  upsertByEmail(
    customer: Customer,
  ): Promise<Result<UpsertedCustomer, UnexpectedError>>;
}

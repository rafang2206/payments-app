import { DomainError } from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { Customer } from '../domain/customer';
import { customerNotFound } from '../domain/customer.errors';
import { CustomerRepository } from '../domain/customer.repository';

/** One customer, or `CUSTOMER_NOT_FOUND`. */
export class GetCustomerUseCase {
  constructor(private readonly customers: CustomerRepository) {}

  async execute(id: string): Promise<Result<Customer, DomainError>> {
    const found = await this.customers.findById(id);
    return found.flatMap((customer) =>
      customer ? ok(customer) : fail(customerNotFound(id)),
    );
  }
}

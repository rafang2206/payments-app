import { Clock } from '../../../shared/domain/clock';
import { DomainError } from '../../../shared/domain/domain-error';
import { IdGenerator } from '../../../shared/domain/id-generator';
import { Result } from '../../../shared/domain/result';
import { Customer } from '../domain/customer';
import {
  CustomerRepository,
  UpsertedCustomer,
} from '../domain/customer.repository';

export interface RegisterCustomerCommand {
  fullName: string;
  email: string;
  phone: string;
}

/**
 * Creates the customer, or updates the name and phone of the one with the
 * same email, so that a returning buyer keeps one record.
 */
export class RegisterCustomerUseCase {
  constructor(
    private readonly customers: CustomerRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  execute(
    command: RegisterCustomerCommand,
  ): Promise<Result<UpsertedCustomer, DomainError>> {
    const now = this.clock.now();
    return Customer.create({
      id: this.ids.next(),
      ...command,
      createdAt: now,
      updatedAt: now,
    }).flatMapAsync((customer) => this.customers.upsertByEmail(customer));
  }
}

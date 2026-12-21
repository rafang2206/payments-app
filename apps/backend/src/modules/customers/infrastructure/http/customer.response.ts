import { Customer } from '../../domain/customer';

/** A customer as the API returns it. */
export class CustomerResponse {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  createdAt: string;
  updatedAt: string;

  static from(customer: Customer): CustomerResponse {
    return Object.assign(new CustomerResponse(), {
      id: customer.id,
      fullName: customer.fullName,
      email: customer.email,
      phone: customer.phone,
      createdAt: customer.createdAt.toISOString(),
      updatedAt: customer.updatedAt.toISOString(),
    });
  }
}

import { Customer } from '../../domain/customer';
import { CustomerOrmEntity } from './customer.orm-entity';

/** Converts between the domain entity and its database row. */
export const CustomerMapper = {
  toDomain(row: CustomerOrmEntity): Customer {
    return Customer.restore({
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  },

  toPersistence(customer: Customer): CustomerOrmEntity {
    const row = new CustomerOrmEntity();
    row.id = customer.id;
    row.fullName = customer.fullName;
    row.email = customer.email;
    row.phone = customer.phone;
    row.createdAt = customer.createdAt;
    row.updatedAt = customer.updatedAt;
    return row;
  },
};

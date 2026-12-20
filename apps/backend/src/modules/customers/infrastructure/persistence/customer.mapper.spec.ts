import { customerProps } from '../../../../../test/fixtures/entities';
import { Customer } from '../../domain/customer';
import { CustomerOrmEntity } from './customer.orm-entity';
import { CustomerMapper } from './customer.mapper';

describe('CustomerMapper', () => {
  it('converts a domain entity into a row and back without losing data', () => {
    const customer = Customer.restore(customerProps());

    const row = CustomerMapper.toPersistence(customer);

    expect(row).toBeInstanceOf(CustomerOrmEntity);
    expect(row).toEqual(expect.objectContaining(customerProps()));
    expect(CustomerMapper.toDomain(row)).toEqual(customer);
  });
});

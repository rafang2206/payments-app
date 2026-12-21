import { Repository } from 'typeorm';
import { customerProps, IDS } from '../../../../../test/fixtures/entities';
import { UnexpectedError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { Customer } from '../../domain/customer';
import { CustomerMapper } from './customer.mapper';
import { CustomerOrmEntity } from './customer.orm-entity';
import { TypeOrmCustomerRepository } from './typeorm-customer.repository';

const customer = Customer.restore(customerProps());

const setup = () => {
  const rows = { findOneBy: jest.fn(), query: jest.fn() };
  const repository = new TypeOrmCustomerRepository(
    rows as unknown as Repository<CustomerOrmEntity>,
  );
  return { rows, repository };
};

const returnedRow = (inserted: boolean) => ({
  id: customer.id,
  full_name: customer.fullName,
  email: customer.email,
  phone: customer.phone,
  created_at: customer.createdAt,
  updated_at: customer.updatedAt,
  inserted,
});

describe('TypeOrmCustomerRepository', () => {
  describe('findById', () => {
    it('returns the domain customer, or null', async () => {
      const { rows, repository } = setup();
      rows.findOneBy
        .mockResolvedValueOnce(CustomerMapper.toPersistence(customer))
        .mockResolvedValueOnce(null);

      await expect(repository.findById(IDS.customer)).resolves.toEqual(
        ok(customer),
      );
      await expect(repository.findById(IDS.customer)).resolves.toEqual(
        ok(null),
      );
      expect(rows.findOneBy).toHaveBeenCalledWith({ id: IDS.customer });
    });
  });

  describe('upsertByEmail', () => {
    it('inserts or updates by email in one statement', async () => {
      const { rows, repository } = setup();
      rows.query.mockResolvedValue([returnedRow(true)]);

      await repository.upsertByEmail(customer);

      const [sql, parameters] = rows.query.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain('ON CONFLICT ON CONSTRAINT customers_email_unique');
      expect(sql).toContain('(xmax = 0) AS inserted');
      expect(parameters).toEqual([
        customer.id,
        customer.fullName,
        customer.email,
        customer.phone,
        customer.createdAt,
        customer.updatedAt,
      ]);
    });

    it.each([true, false])(
      'reports created: %p with the stored customer',
      async (inserted) => {
        const { rows, repository } = setup();
        rows.query.mockResolvedValue([returnedRow(inserted)]);

        await expect(repository.upsertByEmail(customer)).resolves.toEqual(
          ok({ customer, created: inserted }),
        );
      },
    );
  });

  it('turns a database failure into an UnexpectedError', async () => {
    const { rows, repository } = setup();
    rows.findOneBy.mockRejectedValue(new Error('down'));
    rows.query.mockRejectedValue(new Error('down'));

    await expect(repository.findById(IDS.customer)).resolves.toEqual(
      fail(new UnexpectedError()),
    );
    await expect(repository.upsertByEmail(customer)).resolves.toEqual(
      fail(new UnexpectedError()),
    );
  });
});

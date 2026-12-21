import { customerProps, IDS } from '../../../../test/fixtures/entities';
import { UnexpectedError } from '../../../shared/domain/domain-error';
import { fail, ok } from '../../../shared/domain/result';
import { Customer } from '../domain/customer';
import { CustomerRepository } from '../domain/customer.repository';
import { GetCustomerUseCase } from './get-customer.use-case';
import { RegisterCustomerUseCase } from './register-customer.use-case';

const NOW = new Date('2026-01-15T10:00:00.000Z');
const NEW_ID = '11111111-1111-4111-8111-111111111111';

const repository = (
  overrides: Partial<jest.Mocked<CustomerRepository>> = {},
): jest.Mocked<CustomerRepository> => ({
  findById: jest.fn(),
  upsertByEmail: jest.fn(),
  ...overrides,
});

const registerWith = (customers: CustomerRepository) =>
  new RegisterCustomerUseCase(
    customers,
    { next: () => NEW_ID },
    { now: () => NOW },
  );

describe('RegisterCustomerUseCase', () => {
  const command = {
    fullName: ' Ana Gómez ',
    email: 'Ana.Gomez@Example.com',
    phone: '300 123 4567',
  };

  it('saves a normalised customer with a new id and returns the outcome', async () => {
    const upsertByEmail = jest
      .fn()
      .mockImplementation((customer: Customer) =>
        Promise.resolve(ok({ customer, created: true })),
      );

    const result = await registerWith(repository({ upsertByEmail })).execute(
      command,
    );

    const expected = {
      id: NEW_ID,
      fullName: 'Ana Gómez',
      email: 'ana.gomez@example.com',
      phone: '3001234567',
      createdAt: NOW,
      updatedAt: NOW,
    };
    expect(upsertByEmail).toHaveBeenCalledWith(
      expect.objectContaining(expected),
    );
    expect(result).toMatchObject({
      ok: true,
      value: { created: true, customer: expected },
    });
  });

  it('fails without saving when a field is invalid', async () => {
    const upsertByEmail = jest.fn();

    const result = await registerWith(repository({ upsertByEmail })).execute({
      ...command,
      email: 'not-an-email',
    });

    expect(result.match({ ok: () => '', fail: (e) => e.code })).toBe(
      'INVALID_EMAIL',
    );
    expect(upsertByEmail).not.toHaveBeenCalled();
  });

  it('passes a storage failure through', async () => {
    const failure = fail(new UnexpectedError());

    await expect(
      registerWith(
        repository({ upsertByEmail: jest.fn().mockResolvedValue(failure) }),
      ).execute(command),
    ).resolves.toEqual(failure);
  });
});

describe('GetCustomerUseCase', () => {
  const customer = Customer.restore(customerProps());

  it('returns the customer', async () => {
    const findById = jest.fn().mockResolvedValue(ok(customer));

    await expect(
      new GetCustomerUseCase(repository({ findById })).execute(IDS.customer),
    ).resolves.toEqual(ok(customer));
    expect(findById).toHaveBeenCalledWith(IDS.customer);
  });

  it('fails with CUSTOMER_NOT_FOUND when there is none', async () => {
    const result = await new GetCustomerUseCase(
      repository({ findById: jest.fn().mockResolvedValue(ok(null)) }),
    ).execute(IDS.customer);

    expect(result.match({ ok: () => '', fail: (e) => e.code })).toBe(
      'CUSTOMER_NOT_FOUND',
    );
  });
});

import {
  customerProps,
  IDS,
  productProps,
} from '../../../../test/fixtures/entities';
import {
  DomainError,
  UnexpectedError,
} from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { Customer } from '../../customers/domain/customer';
import { CustomerRepository } from '../../customers/domain/customer.repository';
import { Product } from '../../products/domain/product';
import { ProductRepository } from '../../products/domain/product.repository';
import { PendingPurchase } from '../domain/checkout';
import { TransactionRepository } from '../domain/transaction.repository';
import {
  CreateTransactionCommand,
  CreateTransactionUseCase,
} from './create-transaction.use-case';

const NOW = new Date('2026-01-15T10:00:00.000Z');
const settings = {
  fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
  reservationTtlMinutes: 15,
};
const command: CreateTransactionCommand = {
  productId: IDS.product,
  customerId: IDS.customer,
  quantity: 2,
  delivery: {
    address: ' Calle 10 # 43-12 ',
    city: 'Medellín',
    region: 'Antioquia',
    postalCode: null,
  },
};

const code = (result: Result<unknown, DomainError>) =>
  result.match({ ok: () => 'ok', fail: (error) => error.code });

const setup = ({
  product = Product.restore(
    productProps({ priceInCents: 1_000_000, stock: 5, reservedStock: 2 }),
  ) as Product | null,
  customer = Customer.restore(customerProps()) as Customer | null,
  reserved = ok(true) as Result<boolean, UnexpectedError>,
} = {}) => {
  const products = {
    findById: jest.fn().mockResolvedValue(ok(product)),
  } as unknown as jest.Mocked<ProductRepository>;
  const customers = {
    findById: jest.fn().mockResolvedValue(ok(customer)),
  } as unknown as jest.Mocked<CustomerRepository>;
  const createPendingWithReservation = jest.fn().mockResolvedValue(reserved);
  const transactions = {
    createPendingWithReservation,
  } as unknown as TransactionRepository;
  let sequence = 0;
  const useCase = new CreateTransactionUseCase(
    products,
    customers,
    transactions,
    { next: () => `00000000-0000-4000-8000-00000000000${++sequence}` },
    { now: () => NOW },
    settings,
  );
  return { useCase, createPendingWithReservation };
};

describe('CreateTransactionUseCase', () => {
  it('stores a PENDING transaction with its reservation and delivery', async () => {
    const { useCase, createPendingWithReservation } = setup();

    const result = await useCase.execute(command);

    const transactionId = '00000000-0000-4000-8000-000000000001';
    expect(result).toMatchObject({
      ok: true,
      value: {
        transaction: {
          id: transactionId,
          reference: 'TX-00000000000040008000000000000002',
          status: 'PENDING',
          quantity: 2,
          productAmountInCents: 2_000_000,
          totalInCents: 3_300_000,
          customerId: IDS.customer,
          productId: IDS.product,
        },
        reservation: {
          id: '00000000-0000-4000-8000-000000000003',
          transactionId,
          quantity: 2,
          status: 'ACTIVE',
          expiresAt: new Date('2026-01-15T10:15:00.000Z'),
        },
        delivery: {
          id: '00000000-0000-4000-8000-000000000004',
          transactionId,
          address: 'Calle 10 # 43-12',
          postalCode: null,
          status: 'PENDING',
        },
      },
    });
    const value = result.match({
      ok: (purchase) => purchase,
      fail: () => null,
    }) as PendingPurchase;
    expect(createPendingWithReservation).toHaveBeenCalledWith(value);
  });

  it.each([
    ['PRODUCT_NOT_FOUND', { product: null }],
    ['CUSTOMER_NOT_FOUND', { customer: null }],
  ])('fails with %s without reserving', async (expected, overrides) => {
    const { useCase, createPendingWithReservation } = setup(overrides);

    expect(code(await useCase.execute(command))).toBe(expected);
    expect(createPendingWithReservation).not.toHaveBeenCalled();
  });

  it('fails with INSUFFICIENT_STOCK when fewer units are available, without reserving', async () => {
    const { useCase, createPendingWithReservation } = setup();

    expect(code(await useCase.execute({ ...command, quantity: 4 }))).toBe(
      'INSUFFICIENT_STOCK',
    );
    expect(createPendingWithReservation).not.toHaveBeenCalled();
  });

  it('fails with INSUFFICIENT_STOCK when another purchase took the units first', async () => {
    const { useCase } = setup({ reserved: ok(false) });

    expect(code(await useCase.execute(command))).toBe('INSUFFICIENT_STOCK');
  });

  it('fails with a validation error for an invalid delivery', async () => {
    const { useCase, createPendingWithReservation } = setup();

    const result = await useCase.execute({
      ...command,
      delivery: { ...command.delivery, city: ' ' },
    });

    expect(code(result)).toBe('INVALID_CITY');
    expect(createPendingWithReservation).not.toHaveBeenCalled();
  });

  it('passes a storage failure through', async () => {
    const failure = fail(new UnexpectedError());
    const { useCase } = setup({ reserved: failure });

    await expect(useCase.execute(command)).resolves.toEqual(failure);
  });
});

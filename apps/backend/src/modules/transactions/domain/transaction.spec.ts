import { IDS, transactionProps } from '../../../../test/fixtures/entities';
import { Transaction, TransactionStatus } from './transaction';

const errorCode = (result: ReturnType<typeof Transaction.create>) =>
  result.match({ ok: () => null, fail: (error) => error.code });

describe('Transaction', () => {
  describe('create', () => {
    it('builds a valid transaction', () => {
      const props = transactionProps({ reference: ' TX-1 ' });

      expect(Transaction.create(props)).toMatchObject({
        ok: true,
        value: { ...props, reference: 'TX-1' },
      });
    });

    it('accepts fees of zero', () => {
      expect(
        Transaction.create(
          transactionProps({
            productAmountInCents: 1_000,
            baseFeeInCents: 0,
            deliveryFeeInCents: 0,
            totalInCents: 1_000,
          }),
        ).ok,
      ).toBe(true);
    });

    it.each([
      [{ reference: '' }, 'INVALID_REFERENCE'],
      [{ quantity: 0 }, 'INVALID_QUANTITY'],
      [{ productAmountInCents: 0 }, 'INVALID_PRODUCT_AMOUNT_IN_CENTS'],
      [{ baseFeeInCents: -1 }, 'INVALID_BASE_FEE_IN_CENTS'],
      [{ deliveryFeeInCents: 1.5 }, 'INVALID_DELIVERY_FEE_IN_CENTS'],
      [{ totalInCents: 0 }, 'INVALID_TOTAL_IN_CENTS'],
      [{ totalInCents: 27_280_001 }, 'INVALID_TOTAL_IN_CENTS'],
    ])('rejects %p with %s', (overrides, code) => {
      expect(errorCode(Transaction.create(transactionProps(overrides)))).toBe(
        code,
      );
    });
  });

  it('restores a stored transaction as it is', () => {
    const props = transactionProps();

    expect(Transaction.restore(props)).toMatchObject(props);
  });

  it.each([
    [TransactionStatus.Pending, true],
    [TransactionStatus.Approved, false],
    [TransactionStatus.Declined, false],
  ])('a %s transaction is pending: %p', (status, pending) => {
    expect(Transaction.restore(transactionProps({ status })).isPending).toBe(
      pending,
    );
  });

  it('knows whether the payment was sent to the gateway', () => {
    expect(Transaction.restore(transactionProps()).wasSentToGateway).toBe(
      false,
    );
    expect(
      Transaction.restore(transactionProps({ externalId: 'ext-123' }))
        .wasSentToGateway,
    ).toBe(true);
    expect(
      Transaction.restore(
        transactionProps({
          paymentRequestedAt: new Date('2026-01-15T10:01:00Z'),
        }),
      ).wasSentToGateway,
    ).toBe(true);
  });
});

describe('Transaction.open', () => {
  const NOW = new Date('2026-01-15T10:00:00.000Z');
  const open = (
    overrides: Partial<Parameters<typeof Transaction.open>[0]> = {},
  ) =>
    Transaction.open({
      id: IDS.transaction,
      reference: 'TX-1',
      quantity: 3,
      unitPriceInCents: 1_000_000,
      fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
      customerId: IDS.customer,
      productId: IDS.product,
      now: NOW,
      ...overrides,
    });

  it('computes the amounts and starts PENDING, not sent to the gateway', () => {
    expect(open()).toMatchObject({
      ok: true,
      value: {
        status: 'PENDING',
        productAmountInCents: 3_000_000,
        baseFeeInCents: 300_000,
        deliveryFeeInCents: 1_000_000,
        totalInCents: 4_300_000,
        externalId: null,
        createdAt: NOW,
        updatedAt: NOW,
      },
    });
  });

  it('rejects a quantity that is not positive', () => {
    expect(
      open({ quantity: 0 }).match({ ok: () => '', fail: (e) => e.code }),
    ).toBe('INVALID_QUANTITY');
  });
});

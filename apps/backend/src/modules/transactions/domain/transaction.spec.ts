import { transactionProps } from '../../../../test/fixtures/entities';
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
  });
});

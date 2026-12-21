import {
  deliveryProps,
  stockReservationProps,
  transactionProps,
} from '../../../../test/fixtures/entities';
import { Delivery } from '../../deliveries/domain/delivery';
import {
  StockReservation,
  StockReservationProps,
} from '../../products/domain/stock-reservation';
import { ensurePayable } from './payment';
import { Transaction, TransactionProps } from './transaction';

const BEFORE_EXPIRY = new Date('2026-01-15T10:10:00.000Z');

const purchase = (
  transaction: Partial<TransactionProps> = {},
  reservation: Partial<StockReservationProps> = {},
) => ({
  transaction: Transaction.restore(transactionProps(transaction)),
  reservation: StockReservation.restore(stockReservationProps(reservation)),
  delivery: Delivery.restore(deliveryProps()),
});

const code = (p: ReturnType<typeof purchase>, now = BEFORE_EXPIRY) =>
  ensurePayable(p, now).match({ ok: () => 'ok', fail: (e) => e.code });

describe('ensurePayable', () => {
  it('accepts a pending purchase never sent, with an active reservation', () => {
    const pending = purchase();

    expect(ensurePayable(pending, BEFORE_EXPIRY)).toEqual({
      ok: true,
      value: pending,
    });
  });

  it.each([
    [{ status: 'APPROVED' as const }],
    [{ externalId: 'ext-1' }],
    [{ paymentRequestedAt: BEFORE_EXPIRY }],
  ])('refuses %p as already processed', (transaction) => {
    expect(code(purchase(transaction))).toBe('TRANSACTION_ALREADY_PROCESSED');
  });

  it('refuses a released reservation and one past its deadline', () => {
    expect(code(purchase({}, { status: 'RELEASED' }))).toBe(
      'RESERVATION_EXPIRED',
    );
    expect(code(purchase(), new Date('2026-01-15T10:15:00.000Z'))).toBe(
      'RESERVATION_EXPIRED',
    );
  });
});

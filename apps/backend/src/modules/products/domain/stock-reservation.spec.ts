import {
  CREATED_AT,
  stockReservationProps,
} from '../../../../test/fixtures/entities';
import { StockReservation, StockReservationStatus } from './stock-reservation';

const errorCode = (result: ReturnType<typeof StockReservation.create>) =>
  result.match({ ok: () => null, fail: (error) => error.code });

describe('StockReservation', () => {
  describe('create', () => {
    it('builds a valid reservation', () => {
      const props = stockReservationProps();

      expect(StockReservation.create(props)).toMatchObject({
        ok: true,
        value: props,
      });
    });

    it.each([0, -2, 1.5])('rejects a quantity of %p', (quantity) => {
      expect(
        errorCode(StockReservation.create(stockReservationProps({ quantity }))),
      ).toBe('INVALID_QUANTITY');
    });

    it('rejects an expiry that is not after its creation', () => {
      expect(
        errorCode(
          StockReservation.create(
            stockReservationProps({ expiresAt: CREATED_AT }),
          ),
        ),
      ).toBe('INVALID_EXPIRES_AT');
    });
  });

  describe('isExpiredAt', () => {
    const expiresAt = new Date('2026-01-15T10:15:00.000Z');
    const before = new Date('2026-01-15T10:14:59.999Z');

    it('is false for an active reservation before its deadline', () => {
      expect(
        StockReservation.restore(
          stockReservationProps({ expiresAt }),
        ).isExpiredAt(before),
      ).toBe(false);
    });

    it('is true for an active reservation from its deadline on', () => {
      expect(
        StockReservation.restore(
          stockReservationProps({ expiresAt }),
        ).isExpiredAt(expiresAt),
      ).toBe(true);
    });

    it.each([StockReservationStatus.Consumed, StockReservationStatus.Released])(
      'is false for a %s reservation, which holds no units',
      (status) => {
        expect(
          StockReservation.restore(
            stockReservationProps({ status, expiresAt }),
          ).isExpiredAt(new Date('2027-01-01')),
        ).toBe(false);
      },
    );
  });
});

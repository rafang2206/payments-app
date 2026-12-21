import { isFinalStatus, settlementFor } from './settlement';

describe('settlementFor', () => {
  it('sells the reserved units and assigns the delivery when approved', () => {
    expect(settlementFor('APPROVED')).toEqual({
      status: 'APPROVED',
      reservation: 'CONSUMED',
      reducesStock: true,
      delivery: 'ASSIGNED',
    });
  });

  it.each(['DECLINED', 'ERROR', 'VOIDED'] as const)(
    'releases the units without touching the stock when %s',
    (status) => {
      expect(settlementFor(status)).toEqual({
        status,
        reservation: 'RELEASED',
        reducesStock: false,
        delivery: 'CANCELLED',
      });
    },
  );
});

describe('isFinalStatus', () => {
  it('is false only for PENDING', () => {
    expect(isFinalStatus('PENDING')).toBe(false);
    expect(isFinalStatus('APPROVED')).toBe(true);
    expect(isFinalStatus('ERROR')).toBe(true);
  });
});

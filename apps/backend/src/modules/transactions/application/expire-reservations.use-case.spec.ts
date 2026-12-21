import { UnexpectedError } from '../../../shared/domain/domain-error';
import { fail, ok } from '../../../shared/domain/result';
import { TransactionRepository } from '../domain/transaction.repository';
import {
  EXPIRY_BATCH_SIZE,
  ExpireReservationsUseCase,
  RESERVATION_EXPIRED_MESSAGE,
} from './expire-reservations.use-case';

const NOW = new Date('2026-01-15T10:30:00.000Z');

const setup = () => {
  const transactions = {
    findExpiredUnsent: jest.fn().mockResolvedValue(ok(['a', 'b', 'c'])),
    finalize: jest
      .fn()
      .mockResolvedValueOnce(ok('finalized'))
      .mockResolvedValueOnce(ok('skipped'))
      .mockResolvedValueOnce(ok('finalized')),
  };
  const useCase = new ExpireReservationsUseCase(
    transactions as unknown as TransactionRepository,
    { now: () => NOW },
  );
  return { useCase, transactions };
};

describe('ExpireReservationsUseCase', () => {
  it('expires each due purchase as ERROR, only if it was never sent, and counts them', async () => {
    const { useCase, transactions } = setup();

    await expect(useCase.execute()).resolves.toEqual(ok(2));

    expect(transactions.findExpiredUnsent).toHaveBeenCalledWith(
      NOW,
      EXPIRY_BATCH_SIZE,
    );
    expect(transactions.finalize).toHaveBeenCalledWith(
      'a',
      expect.objectContaining({
        status: 'ERROR',
        reservation: 'RELEASED',
        reducesStock: false,
      }),
      RESERVATION_EXPIRED_MESSAGE,
      { onlyIfUnsent: true },
    );
    expect(transactions.finalize).toHaveBeenCalledTimes(3);
  });

  it('stops at the first storage failure', async () => {
    const { useCase, transactions } = setup();
    transactions.finalize.mockReset();
    transactions.finalize.mockResolvedValue(fail(new UnexpectedError()));

    await expect(useCase.execute()).resolves.toEqual(
      fail(new UnexpectedError()),
    );
    expect(transactions.finalize).toHaveBeenCalledTimes(1);
  });

  it('passes a failure to find them through', async () => {
    const { useCase, transactions } = setup();
    transactions.findExpiredUnsent.mockResolvedValue(
      fail(new UnexpectedError()),
    );

    await expect(useCase.execute()).resolves.toEqual(
      fail(new UnexpectedError()),
    );
    expect(transactions.finalize).not.toHaveBeenCalled();
  });
});

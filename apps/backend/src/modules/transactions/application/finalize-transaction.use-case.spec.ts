import {
  deliveryProps,
  IDS,
  stockReservationProps,
  transactionProps,
} from '../../../../test/fixtures/entities';
import {
  DomainError,
  UnexpectedError,
} from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { Delivery } from '../../deliveries/domain/delivery';
import { StockReservation } from '../../products/domain/stock-reservation';
import { Transaction } from '../domain/transaction';
import { TransactionRepository } from '../domain/transaction.repository';
import { FinalizeTransactionUseCase } from './finalize-transaction.use-case';

const purchase = {
  transaction: Transaction.restore(transactionProps({ status: 'APPROVED' })),
  reservation: StockReservation.restore(
    stockReservationProps({ status: 'CONSUMED' }),
  ),
  delivery: Delivery.restore(deliveryProps({ status: 'ASSIGNED' })),
};

const code = (result: Result<unknown, DomainError>) =>
  result.match({ ok: () => 'ok', fail: (error) => error.code });

const setup = () => {
  const transactions = {
    finalize: jest.fn().mockResolvedValue(ok('finalized')),
    findPurchase: jest.fn().mockResolvedValue(ok(purchase)),
  };
  const useCase = new FinalizeTransactionUseCase(
    transactions as unknown as TransactionRepository,
  );
  return { useCase, transactions };
};

describe('FinalizeTransactionUseCase', () => {
  it('applies the settlement of a final status and returns the stored purchase', async () => {
    const { useCase, transactions } = setup();

    const result = await useCase.execute({
      transactionId: IDS.transaction,
      status: 'APPROVED',
      statusMessage: 'Aprobada',
    });

    expect(result).toEqual(ok(purchase));
    expect(transactions.finalize).toHaveBeenCalledWith(
      IDS.transaction,
      expect.objectContaining({ status: 'APPROVED', reducesStock: true }),
      'Aprobada',
    );
  });

  it('changes nothing for a transaction that was already final', async () => {
    const { useCase, transactions } = setup();
    transactions.finalize.mockResolvedValue(ok('already-final'));

    await expect(
      useCase.execute({
        transactionId: IDS.transaction,
        status: 'DECLINED',
        statusMessage: null,
      }),
    ).resolves.toEqual(ok(purchase));
  });

  it('only reads the purchase for a PENDING status', async () => {
    const { useCase, transactions } = setup();

    await useCase.execute({
      transactionId: IDS.transaction,
      status: 'PENDING',
      statusMessage: null,
    });

    expect(transactions.finalize).not.toHaveBeenCalled();
    expect(transactions.findPurchase).toHaveBeenCalledWith(IDS.transaction);
  });

  it.each([
    ['the finalization', { finalize: ok('not-found') }],
    ['the read', { findPurchase: ok(null) }],
  ])(
    'fails with TRANSACTION_NOT_FOUND when %s finds nothing',
    async (_, answers) => {
      const { useCase, transactions } = setup();
      for (const [method, answer] of Object.entries(answers)) {
        transactions[method as keyof typeof transactions].mockResolvedValue(
          answer,
        );
      }

      expect(
        code(
          await useCase.execute({
            transactionId: IDS.transaction,
            status: 'ERROR',
            statusMessage: null,
          }),
        ),
      ).toBe('TRANSACTION_NOT_FOUND');
    },
  );

  it('passes a storage failure through without reading', async () => {
    const { useCase, transactions } = setup();
    transactions.finalize.mockResolvedValue(fail(new UnexpectedError()));

    expect(
      code(
        await useCase.execute({
          transactionId: IDS.transaction,
          status: 'VOIDED',
          statusMessage: null,
        }),
      ),
    ).toBe('UNEXPECTED_ERROR');
    expect(transactions.findPurchase).not.toHaveBeenCalled();
  });
});

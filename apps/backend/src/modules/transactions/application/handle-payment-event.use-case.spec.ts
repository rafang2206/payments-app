import { transactionProps } from '../../../../test/fixtures/entities';
import { UnexpectedError } from '../../../shared/domain/domain-error';
import { fail, ok } from '../../../shared/domain/result';
import { PaymentEvent } from '../../payment-gateway/domain/payment-event';
import { Transaction } from '../domain/transaction';
import { TransactionRepository } from '../domain/transaction.repository';
import { FinalizeTransactionUseCase } from './finalize-transaction.use-case';
import { HandlePaymentEventUseCase } from './handle-payment-event.use-case';

const stored = Transaction.restore(transactionProps());
const event: PaymentEvent = {
  type: 'transaction.updated',
  transaction: {
    id: 'ext-1',
    reference: stored.reference,
    status: 'APPROVED',
    statusMessage: 'Aprobada',
    amountInCents: stored.totalInCents,
  },
};

const setup = () => {
  const transactions = {
    findByReference: jest.fn().mockResolvedValue(ok(stored)),
    recordExternalId: jest.fn().mockResolvedValue(ok(undefined)),
  };
  const finalize = { execute: jest.fn().mockResolvedValue(ok({})) };
  const useCase = new HandlePaymentEventUseCase(
    transactions as unknown as TransactionRepository,
    finalize as unknown as FinalizeTransactionUseCase,
  );
  return { useCase, transactions, finalize };
};

describe('HandlePaymentEventUseCase', () => {
  it('stores the gateway id and finalizes with the reported status', async () => {
    const { useCase, transactions, finalize } = setup();

    await expect(useCase.execute(event)).resolves.toEqual(ok('applied'));
    expect(transactions.findByReference).toHaveBeenCalledWith(stored.reference);
    expect(transactions.recordExternalId).toHaveBeenCalledWith(
      stored.id,
      'ext-1',
    );
    expect(finalize.execute).toHaveBeenCalledWith({
      transactionId: stored.id,
      status: 'APPROVED',
      statusMessage: 'Aprobada',
    });
  });

  it('ignores events that are not about transactions', async () => {
    const { useCase, transactions } = setup();

    await expect(
      useCase.execute({ type: 'ignored', name: 'nequi_token.updated' }),
    ).resolves.toEqual(ok('ignored'));
    expect(transactions.findByReference).not.toHaveBeenCalled();
  });

  it('acknowledges a reference that is not ours, changing nothing', async () => {
    const { useCase, transactions, finalize } = setup();
    transactions.findByReference.mockResolvedValue(ok(null));

    await expect(useCase.execute(event)).resolves.toEqual(
      ok('unknown-reference'),
    );
    expect(finalize.execute).not.toHaveBeenCalled();
  });

  it('does not trust a status whose amount is not ours', async () => {
    const { useCase, transactions, finalize } = setup();

    await expect(
      useCase.execute({
        ...event,
        transaction: { ...event.transaction, amountInCents: 100 },
      }),
    ).resolves.toEqual(ok('amount-mismatch'));
    expect(transactions.recordExternalId).not.toHaveBeenCalled();
    expect(finalize.execute).not.toHaveBeenCalled();
  });

  it('passes storage failures through', async () => {
    const { useCase, transactions, finalize } = setup();
    transactions.recordExternalId.mockResolvedValue(
      fail(new UnexpectedError()),
    );

    await expect(useCase.execute(event)).resolves.toEqual(
      fail(new UnexpectedError()),
    );
    expect(finalize.execute).not.toHaveBeenCalled();

    transactions.recordExternalId.mockResolvedValue(ok(undefined));
    finalize.execute.mockResolvedValue(fail(new UnexpectedError()));
    await expect(useCase.execute(event)).resolves.toEqual(
      fail(new UnexpectedError()),
    );
  });
});

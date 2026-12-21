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
import { paymentGatewayTimeout } from '../../payment-gateway/domain/payment-gateway.errors';
import { PaymentGatewayPort } from '../../payment-gateway/domain/payment-gateway.port';
import { StockReservation } from '../../products/domain/stock-reservation';
import { Transaction, TransactionProps } from '../domain/transaction';
import { TransactionRepository } from '../domain/transaction.repository';
import { ExpireReservationsUseCase } from './expire-reservations.use-case';
import { FinalizeTransactionUseCase } from './finalize-transaction.use-case';
import { GetTransactionUseCase } from './get-transaction.use-case';

const BEFORE_EXPIRY = new Date('2026-01-15T10:10:00.000Z');
const AFTER_EXPIRY = new Date('2026-01-15T10:20:00.000Z');

const purchase = (transaction: Partial<TransactionProps> = {}) => ({
  transaction: Transaction.restore(transactionProps(transaction)),
  reservation: StockReservation.restore(stockReservationProps()),
  delivery: Delivery.restore(deliveryProps()),
});

const code = (result: Result<unknown, DomainError>) =>
  result.match({ ok: () => 'ok', fail: (error) => error.code });

const setup = (stored = purchase(), now = BEFORE_EXPIRY) => {
  const transactions = {
    findPurchase: jest.fn().mockResolvedValue(ok(stored)),
  };
  const gateway = {
    findTransaction: jest.fn().mockResolvedValue(
      ok({
        id: 'ext-1',
        reference: 'TX',
        status: 'APPROVED',
        statusMessage: 'Aprobada',
      }),
    ),
  };
  const approved = purchase({ status: 'APPROVED', externalId: 'ext-1' });
  const finalize = { execute: jest.fn().mockResolvedValue(ok(approved)) };
  const expire = { expire: jest.fn().mockResolvedValue(ok(true)) };
  const useCase = new GetTransactionUseCase(
    transactions as unknown as TransactionRepository,
    gateway as unknown as PaymentGatewayPort,
    { now: () => now },
    finalize as unknown as FinalizeTransactionUseCase,
    expire as unknown as ExpireReservationsUseCase,
  );
  return { useCase, transactions, gateway, finalize, expire, approved };
};

describe('GetTransactionUseCase', () => {
  it('returns a final purchase as stored, without calling the gateway', async () => {
    const final = purchase({ status: 'DECLINED', externalId: 'ext-1' });
    const { useCase, gateway } = setup(final);

    await expect(useCase.execute(IDS.transaction)).resolves.toEqual(ok(final));
    expect(gateway.findTransaction).not.toHaveBeenCalled();
  });

  it('syncs a sent PENDING purchase with the gateway and applies its status', async () => {
    const { useCase, gateway, finalize, approved } = setup(
      purchase({ externalId: 'ext-1' }),
    );

    await expect(useCase.execute(IDS.transaction)).resolves.toEqual(
      ok(approved),
    );
    expect(gateway.findTransaction).toHaveBeenCalledWith('ext-1');
    expect(finalize.execute).toHaveBeenCalledWith({
      transactionId: IDS.transaction,
      status: 'APPROVED',
      statusMessage: 'Aprobada',
    });
  });

  it('returns the stored purchase when the gateway cannot be read', async () => {
    const sent = purchase({ externalId: 'ext-1' });
    const { useCase, gateway, finalize } = setup(sent);
    gateway.findTransaction.mockResolvedValue(fail(paymentGatewayTimeout()));

    await expect(useCase.execute(IDS.transaction)).resolves.toEqual(ok(sent));
    expect(finalize.execute).not.toHaveBeenCalled();
  });

  it('expires an unsent purchase whose reservation ended, and returns it updated', async () => {
    const expired = purchase({ status: 'ERROR' });
    const { useCase, transactions, expire } = setup(purchase(), AFTER_EXPIRY);
    transactions.findPurchase
      .mockResolvedValueOnce(ok(purchase()))
      .mockResolvedValueOnce(ok(expired));

    await expect(useCase.execute(IDS.transaction)).resolves.toEqual(
      ok(expired),
    );
    expect(expire.expire).toHaveBeenCalledWith(IDS.transaction);
  });

  it('never expires a purchase whose payment was requested', async () => {
    const claimed = purchase({ paymentRequestedAt: BEFORE_EXPIRY });
    const { useCase, expire, gateway } = setup(claimed, AFTER_EXPIRY);

    await expect(useCase.execute(IDS.transaction)).resolves.toEqual(
      ok(claimed),
    );
    expect(expire.expire).not.toHaveBeenCalled();
    expect(gateway.findTransaction).not.toHaveBeenCalled();
  });

  it('leaves an unsent purchase with a live reservation as it is', async () => {
    const pending = purchase();
    const { useCase, expire } = setup(pending, BEFORE_EXPIRY);

    await expect(useCase.execute(IDS.transaction)).resolves.toEqual(
      ok(pending),
    );
    expect(expire.expire).not.toHaveBeenCalled();
  });

  it('fails with TRANSACTION_NOT_FOUND', async () => {
    const { useCase, transactions } = setup();
    transactions.findPurchase.mockResolvedValue(ok(null));

    expect(code(await useCase.execute(IDS.transaction))).toBe(
      'TRANSACTION_NOT_FOUND',
    );
  });

  it('passes a failure to expire through', async () => {
    const { useCase, expire } = setup(purchase(), AFTER_EXPIRY);
    expire.expire.mockResolvedValue(fail(new UnexpectedError()));

    expect(code(await useCase.execute(IDS.transaction))).toBe(
      'UNEXPECTED_ERROR',
    );
  });
});

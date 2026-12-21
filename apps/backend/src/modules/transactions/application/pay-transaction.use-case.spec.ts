import {
  customerProps,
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
import { Customer } from '../../customers/domain/customer';
import { CustomerRepository } from '../../customers/domain/customer.repository';
import { Delivery } from '../../deliveries/domain/delivery';
import {
  paymentGatewayRejected,
  paymentGatewayTimeout,
} from '../../payment-gateway/domain/payment-gateway.errors';
import { PaymentGatewayPort } from '../../payment-gateway/domain/payment-gateway.port';
import { StockReservation } from '../../products/domain/stock-reservation';
import { Transaction, TransactionStatus } from '../domain/transaction';
import { PendingPurchase } from '../domain/checkout';
import { TransactionRepository } from '../domain/transaction.repository';
import {
  FinalizeTransactionCommand,
  FinalizeTransactionUseCase,
} from './finalize-transaction.use-case';
import { PayTransactionUseCase } from './pay-transaction.use-case';

const NOW = new Date('2026-01-15T10:05:00.000Z');
const payment = {
  cardToken: 'tok_test_1234',
  installments: 3,
  acceptanceToken: 'jwt-a',
  personalDataAuthToken: 'jwt-b',
};
const purchase = {
  transaction: Transaction.restore(transactionProps()),
  reservation: StockReservation.restore(stockReservationProps()),
  delivery: Delivery.restore(deliveryProps({ postalCode: null })),
};
const customer = Customer.restore(customerProps());
const gatewayTx = (status: string) => ({
  id: 'ext-1',
  reference: purchase.transaction.reference,
  status,
  statusMessage: status === 'DECLINED' ? 'Fondos insuficientes' : null,
});

const stored = (status: TransactionStatus, statusMessage: string | null) => ({
  ...purchase,
  transaction: Transaction.restore(
    transactionProps({ status, statusMessage, externalId: 'ext-1' }),
  ),
});

const code = (result: Result<unknown, DomainError>) =>
  result.match({ ok: () => 'ok', fail: (error) => error.code });

const setup = () => {
  const transactions = {
    createPendingWithReservation: jest.fn(),
    findPurchase: jest.fn().mockResolvedValue(ok(purchase)),
    claimForPayment: jest.fn().mockResolvedValue(ok(true)),
    releasePaymentClaim: jest.fn().mockResolvedValue(ok(undefined)),
    recordExternalId: jest.fn().mockResolvedValue(ok(undefined)),
    finalize: jest.fn(),
    findExpiredUnsent: jest.fn(),
    findByReference: jest.fn(),
  } satisfies jest.Mocked<TransactionRepository>;
  const customers = {
    findById: jest.fn().mockResolvedValue(ok(customer)),
    upsertByEmail: jest.fn(),
  } satisfies jest.Mocked<CustomerRepository>;
  const gateway = {
    getAcceptanceTokens: jest.fn(),
    getCardEncryptionKey: jest.fn(),
    createCardPayment: jest.fn().mockResolvedValue(ok(gatewayTx('PENDING'))),
    findTransaction: jest.fn().mockResolvedValue(ok(gatewayTx('APPROVED'))),
  } satisfies jest.Mocked<PaymentGatewayPort>;
  const delay = { wait: jest.fn().mockResolvedValue(undefined) };
  // Stores what it is told, as the real one does for a PENDING purchase.
  const finalize = {
    execute: jest.fn(
      ({ status, statusMessage }: FinalizeTransactionCommand) =>
        Promise.resolve(ok(stored(status, statusMessage))) as Promise<
          Result<PendingPurchase, DomainError>
        >,
    ),
  };
  const useCase = new PayTransactionUseCase(
    transactions,
    customers,
    gateway,
    { now: () => NOW },
    delay,
    { attempts: 3, intervalMs: 1000 },
    finalize as unknown as FinalizeTransactionUseCase,
  );
  return { useCase, transactions, customers, gateway, delay, finalize };
};

describe('PayTransactionUseCase', () => {
  it('claims, sends the server amount once, stores the gateway id and waits for the final status', async () => {
    const { useCase, transactions, gateway, delay, finalize } = setup();

    const result = await useCase.execute(IDS.transaction, payment);

    expect(result).toEqual(
      ok({
        purchase: stored('APPROVED', null),
        externalId: 'ext-1',
        status: 'APPROVED',
        statusMessage: null,
      }),
    );
    expect(finalize.execute).toHaveBeenCalledWith({
      transactionId: IDS.transaction,
      status: 'APPROVED',
      statusMessage: null,
    });
    expect(transactions.claimForPayment).toHaveBeenCalledWith(
      IDS.transaction,
      NOW,
    );
    expect(gateway.createCardPayment).toHaveBeenCalledTimes(1);
    expect(gateway.createCardPayment).toHaveBeenCalledWith({
      reference: 'TX-20260115-0001',
      amountInCents: 27_280_000,
      currency: 'COP',
      customerEmail: customer.email,
      cardToken: 'tok_test_1234',
      installments: 3,
      acceptanceToken: 'jwt-a',
      personalDataAuthToken: 'jwt-b',
      customer: { fullName: customer.fullName, phoneNumber: customer.phone },
      shippingAddress: {
        address: purchase.delivery.address,
        city: purchase.delivery.city,
        region: purchase.delivery.region,
        country: 'CO',
        postalCode: null,
        recipientName: customer.fullName,
        phoneNumber: customer.phone,
      },
    });
    expect(transactions.recordExternalId).toHaveBeenCalledWith(
      IDS.transaction,
      'ext-1',
    );
    expect(delay.wait).toHaveBeenCalledTimes(1);
    expect(delay.wait).toHaveBeenCalledWith(1000);
  });

  it('does not wait when the gateway answers with a final status', async () => {
    const { useCase, gateway, delay } = setup();
    gateway.createCardPayment.mockResolvedValue(ok(gatewayTx('DECLINED')));

    const result = await useCase.execute(IDS.transaction, payment);

    expect(result).toMatchObject({
      value: { status: 'DECLINED', statusMessage: 'Fondos insuficientes' },
    });
    expect(delay.wait).not.toHaveBeenCalled();
    expect(gateway.findTransaction).not.toHaveBeenCalled();
  });

  it('answers PENDING after the attempts run out', async () => {
    const { useCase, gateway, delay } = setup();
    gateway.findTransaction.mockResolvedValue(ok(gatewayTx('PENDING')));

    const result = await useCase.execute(IDS.transaction, payment);

    expect(result).toMatchObject({ value: { status: 'PENDING' } });
    expect(gateway.findTransaction).toHaveBeenCalledTimes(3);
    expect(delay.wait).toHaveBeenCalledTimes(3);
  });

  it('stops waiting, still PENDING, when a status read fails', async () => {
    const { useCase, gateway } = setup();
    gateway.findTransaction.mockResolvedValue(fail(paymentGatewayTimeout()));

    const result = await useCase.execute(IDS.transaction, payment);

    expect(result).toMatchObject({ ok: true, value: { status: 'PENDING' } });
    expect(gateway.findTransaction).toHaveBeenCalledTimes(1);
  });

  it('fails with TRANSACTION_NOT_FOUND', async () => {
    const { useCase, transactions, gateway } = setup();
    transactions.findPurchase.mockResolvedValue(ok(null));

    expect(code(await useCase.execute(IDS.transaction, payment))).toBe(
      'TRANSACTION_NOT_FOUND',
    );
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it('fails with RESERVATION_EXPIRED without claiming nor calling the gateway', async () => {
    const { useCase, transactions, gateway } = setup();
    transactions.findPurchase.mockResolvedValue(
      ok({
        ...purchase,
        reservation: StockReservation.restore(
          stockReservationProps({ expiresAt: NOW }),
        ),
      }),
    );

    expect(code(await useCase.execute(IDS.transaction, payment))).toBe(
      'RESERVATION_EXPIRED',
    );
    expect(transactions.claimForPayment).not.toHaveBeenCalled();
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it('fails with CUSTOMER_NOT_FOUND without claiming', async () => {
    const { useCase, transactions, customers } = setup();
    customers.findById.mockResolvedValue(ok(null));

    expect(code(await useCase.execute(IDS.transaction, payment))).toBe(
      'CUSTOMER_NOT_FOUND',
    );
    expect(transactions.claimForPayment).not.toHaveBeenCalled();
  });

  it('fails with TRANSACTION_ALREADY_PROCESSED when another request won the claim', async () => {
    const { useCase, transactions, gateway } = setup();
    transactions.claimForPayment.mockResolvedValue(ok(false));

    expect(code(await useCase.execute(IDS.transaction, payment))).toBe(
      'TRANSACTION_ALREADY_PROCESSED',
    );
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it('frees the claim when the gateway rejects the request', async () => {
    const { useCase, transactions, gateway } = setup();
    gateway.createCardPayment.mockResolvedValue(
      fail(paymentGatewayRejected('INPUT_VALIDATION_ERROR')),
    );

    expect(code(await useCase.execute(IDS.transaction, payment))).toBe(
      'PAYMENT_GATEWAY_REJECTED',
    );
    expect(transactions.releasePaymentClaim).toHaveBeenCalledWith(
      IDS.transaction,
    );
    expect(transactions.recordExternalId).not.toHaveBeenCalled();
  });

  it('keeps the claim after a timeout, because the payment may exist', async () => {
    const { useCase, transactions, gateway } = setup();
    gateway.createCardPayment.mockResolvedValue(fail(paymentGatewayTimeout()));

    expect(code(await useCase.execute(IDS.transaction, payment))).toBe(
      'PAYMENT_GATEWAY_TIMEOUT',
    );
    expect(transactions.releasePaymentClaim).not.toHaveBeenCalled();
  });

  it('passes a failure to finalize through', async () => {
    const { useCase, finalize } = setup();
    finalize.execute.mockResolvedValue(fail(new UnexpectedError()));

    expect(code(await useCase.execute(IDS.transaction, payment))).toBe(
      'UNEXPECTED_ERROR',
    );
  });

  it('passes a failure to store the gateway id through, without waiting', async () => {
    const { useCase, transactions, gateway } = setup();
    transactions.recordExternalId.mockResolvedValue(
      fail(new UnexpectedError()),
    );

    expect(code(await useCase.execute(IDS.transaction, payment))).toBe(
      'UNEXPECTED_ERROR',
    );
    expect(gateway.findTransaction).not.toHaveBeenCalled();
  });
});

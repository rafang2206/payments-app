import { HttpStatus } from '@nestjs/common';
import {
  deliveryProps,
  IDS,
  stockReservationProps,
  transactionProps,
} from '../../../../../test/fixtures/entities';
import {
  ConflictError,
  NotFoundError,
} from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { Delivery } from '../../../deliveries/domain/delivery';
import { StockReservation } from '../../../products/domain/stock-reservation';
import { CreateTransactionUseCase } from '../../application/create-transaction.use-case';
import { GetTransactionUseCase } from '../../application/get-transaction.use-case';
import { PayTransactionUseCase } from '../../application/pay-transaction.use-case';
import { Transaction } from '../../domain/transaction';
import { TransactionsController } from './transactions.controller';

const purchase = {
  transaction: Transaction.restore(transactionProps()),
  reservation: StockReservation.restore(stockReservationProps()),
  delivery: Delivery.restore(deliveryProps()),
};
const delivery = {
  address: 'Calle 10 # 43-12',
  city: 'Medellín',
  region: 'Antioquia',
};
const body = {
  productId: IDS.product,
  customerId: IDS.customer,
  quantity: 2,
  delivery,
};

const setup = () => {
  const createTransaction = { execute: jest.fn() };
  const payTransaction = { execute: jest.fn() };
  const getTransaction = { execute: jest.fn() };
  const controller = new TransactionsController(
    createTransaction as unknown as CreateTransactionUseCase,
    payTransaction as unknown as PayTransactionUseCase,
    getTransaction as unknown as GetTransactionUseCase,
  );
  return { controller, createTransaction, payTransaction, getTransaction };
};

describe('TransactionsController', () => {
  it('returns the purchase with the amounts and the reservation deadline', async () => {
    const { controller, createTransaction } = setup();
    createTransaction.execute.mockResolvedValue(ok(purchase));

    await expect(controller.create(body)).resolves.toMatchObject({
      id: IDS.transaction,
      reference: 'TX-20260115-0001',
      status: 'PENDING',
      currency: 'COP',
      amounts: {
        productAmountInCents: 25_980_000,
        baseFeeInCents: 300_000,
        deliveryFeeInCents: 1_000_000,
        totalInCents: 27_280_000,
      },
      paymentSent: false,
      reservationExpiresAt: '2026-01-15T10:15:00.000Z',
      delivery: { id: IDS.delivery, editable: true },
      createdAt: '2026-01-15T10:00:00.000Z',
    });
  });

  it('passes a missing postal code as null', async () => {
    const { controller, createTransaction } = setup();
    createTransaction.execute.mockResolvedValue(ok(purchase));

    await controller.create(body);
    await controller.create({
      ...body,
      delivery: { ...delivery, postalCode: '050021' },
    });

    expect(createTransaction.execute).toHaveBeenNthCalledWith(1, {
      ...body,
      delivery: { ...delivery, postalCode: null },
    });
    expect(createTransaction.execute).toHaveBeenNthCalledWith(2, {
      ...body,
      delivery: { ...delivery, postalCode: '050021' },
    });
  });

  it('answers 409 when the units are not available', async () => {
    const { controller, createTransaction } = setup();
    createTransaction.execute.mockResolvedValue(
      fail(new ConflictError('INSUFFICIENT_STOCK', 'No units')),
    );

    await expect(controller.create(body)).rejects.toMatchObject({
      status: HttpStatus.CONFLICT,
    });
  });

  describe('pay', () => {
    const payment = {
      cardToken: 'tok_test_1234',
      installments: 1,
      acceptanceToken: 'jwt-a',
      personalDataAuthToken: 'jwt-b',
    };

    it('returns the gateway status of the payment, without the card token', async () => {
      const { controller, payTransaction } = setup();
      payTransaction.execute.mockResolvedValue(
        ok({
          purchase,
          externalId: 'ext-1',
          status: 'APPROVED',
          statusMessage: null,
        }),
      );

      const response = await controller.pay(IDS.transaction, payment);

      expect(response).toEqual({
        transactionId: IDS.transaction,
        reference: 'TX-20260115-0001',
        externalId: 'ext-1',
        status: 'APPROVED',
        statusMessage: null,
        totalInCents: 27_280_000,
        currency: 'COP',
      });
      expect(JSON.stringify(response)).not.toContain('tok_test_1234');
      expect(payTransaction.execute).toHaveBeenCalledWith(
        IDS.transaction,
        payment,
      );
    });

    it('answers 409 when the payment was already sent', async () => {
      const { controller, payTransaction } = setup();
      payTransaction.execute.mockResolvedValue(
        fail(new ConflictError('TRANSACTION_ALREADY_PROCESSED', 'Sent')),
      );

      await expect(
        controller.pay(IDS.transaction, payment),
      ).rejects.toMatchObject({ status: HttpStatus.CONFLICT });
    });
  });

  describe('findOne', () => {
    it('returns the purchase with its status and message', async () => {
      const { controller, getTransaction } = setup();
      getTransaction.execute.mockResolvedValue(
        ok({
          ...purchase,
          transaction: Transaction.restore(
            transactionProps({
              status: 'DECLINED',
              statusMessage: 'Fondos insuficientes',
            }),
          ),
        }),
      );

      await expect(controller.findOne(IDS.transaction)).resolves.toMatchObject({
        id: IDS.transaction,
        status: 'DECLINED',
        statusMessage: 'Fondos insuficientes',
        amounts: { totalInCents: 27_280_000 },
        delivery: { id: IDS.delivery },
        updatedAt: '2026-01-15T10:05:00.000Z',
      });
      expect(getTransaction.execute).toHaveBeenCalledWith(IDS.transaction);
    });

    it('answers 404 for a missing transaction', async () => {
      const { controller, getTransaction } = setup();
      getTransaction.execute.mockResolvedValue(
        fail(new NotFoundError('TRANSACTION_NOT_FOUND', 'Missing')),
      );

      await expect(controller.findOne(IDS.transaction)).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
      });
    });
  });
});

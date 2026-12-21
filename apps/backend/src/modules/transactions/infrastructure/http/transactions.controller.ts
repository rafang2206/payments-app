import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/domain-error.mapper';
import { uuidParam } from '../../../../shared/infrastructure/http/uuid-param.pipe';
import { CreateTransactionUseCase } from '../../application/create-transaction.use-case';
import { GetTransactionUseCase } from '../../application/get-transaction.use-case';
import { PayTransactionUseCase } from '../../application/pay-transaction.use-case';
import { TransactionResponse, PaymentResponse } from './transaction.response';

/**
 * Each purchase holds units of stock until it is paid or expires, and each
 * payment calls the gateway: both get a lower limit per client IP.
 */
export const CHECKOUT_RATE_LIMIT = { default: { limit: 10, ttl: 60_000 } };
import {
  type CreateTransactionBody,
  createTransactionSchema,
  type PayTransactionBody,
  payTransactionSchema,
} from './transaction.schemas';

const transactionId = uuidParam('INVALID_TRANSACTION_ID');

@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly payTransaction: PayTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
  ) {}

  /**
   * A purchase with its latest status. A `PENDING` one is synced with the
   * gateway first, or expired if its reservation ended before paying.
   */
  @Get(':id')
  async findOne(
    @Param('id', transactionId) id: string,
  ): Promise<TransactionResponse> {
    return TransactionResponse.from(
      unwrapOrThrow(await this.getTransaction.execute(id)),
    );
  }

  /**
   * Opens a `PENDING` purchase and reserves its units. 409
   * `INSUFFICIENT_STOCK` when not enough units are available.
   */
  @Throttle(CHECKOUT_RATE_LIMIT)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body({ schema: createTransactionSchema }) body: CreateTransactionBody,
  ): Promise<TransactionResponse> {
    const { delivery, ...rest } = body;
    return TransactionResponse.from(
      unwrapOrThrow(
        await this.createTransaction.execute({
          ...rest,
          delivery: { ...delivery, postalCode: delivery.postalCode ?? null },
        }),
      ),
    );
  }

  /**
   * Charges the purchase once. Answers with the gateway's status; `PENDING`
   * means it had not settled yet. 409 if it was already sent or the
   * reservation ended; 502 if the gateway failed.
   */
  @Throttle(CHECKOUT_RATE_LIMIT)
  @Post(':id/payment')
  @HttpCode(HttpStatus.OK)
  async pay(
    @Param('id', transactionId) id: string,
    @Body({ schema: payTransactionSchema }) body: PayTransactionBody,
  ): Promise<PaymentResponse> {
    return PaymentResponse.from(
      unwrapOrThrow(await this.payTransaction.execute(id, body)),
    );
  }
}

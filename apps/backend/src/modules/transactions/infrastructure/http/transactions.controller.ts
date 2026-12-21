import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/domain-error.mapper';
import { CreateTransactionUseCase } from '../../application/create-transaction.use-case';
import { CreatedTransactionResponse } from './transaction.response';
import {
  type CreateTransactionBody,
  createTransactionSchema,
} from './transaction.schemas';

@Controller('transactions')
export class TransactionsController {
  constructor(private readonly createTransaction: CreateTransactionUseCase) {}

  /**
   * Opens a `PENDING` purchase and reserves its units. 409
   * `INSUFFICIENT_STOCK` when not enough units are available.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body({ schema: createTransactionSchema }) body: CreateTransactionBody,
  ): Promise<CreatedTransactionResponse> {
    const { delivery, ...rest } = body;
    return CreatedTransactionResponse.from(
      unwrapOrThrow(
        await this.createTransaction.execute({
          ...rest,
          delivery: { ...delivery, postalCode: delivery.postalCode ?? null },
        }),
      ),
    );
  }
}

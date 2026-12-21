import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/domain-error.mapper';
import { QuotePurchaseUseCase } from '../../application/quote-purchase.use-case';
import { PurchaseQuoteResponse } from './transaction.response';
import {
  type QuotePurchaseBody,
  quotePurchaseSchema,
} from './transaction.schemas';

@Controller('transactions/quote')
export class PurchaseQuotesController {
  constructor(private readonly quotePurchase: QuotePurchaseUseCase) {}

  /**
   * The amounts a purchase would have, computed by the server, for the
   * checkout's summary. Creates and reserves nothing. 409
   * `INSUFFICIENT_STOCK` when not enough units are available now.
   */
  @Post()
  @HttpCode(HttpStatus.OK)
  async quote(
    @Body({ schema: quotePurchaseSchema }) body: QuotePurchaseBody,
  ): Promise<PurchaseQuoteResponse> {
    return PurchaseQuoteResponse.from(
      unwrapOrThrow(await this.quotePurchase.execute(body)),
    );
  }
}

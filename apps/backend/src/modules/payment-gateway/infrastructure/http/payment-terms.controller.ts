import { Controller, Get } from '@nestjs/common';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/domain-error.mapper';
import { GetPaymentTermsUseCase } from '../../application/get-payment-terms.use-case';
import { PaymentTermsResponse } from './payment-terms.response';

/** The contracts the buyer accepts before paying. */
@Controller('payment-terms')
export class PaymentTermsController {
  constructor(private readonly getPaymentTerms: GetPaymentTermsUseCase) {}

  @Get()
  async find(): Promise<PaymentTermsResponse> {
    return PaymentTermsResponse.from(
      unwrapOrThrow(await this.getPaymentTerms.execute()),
    );
  }
}

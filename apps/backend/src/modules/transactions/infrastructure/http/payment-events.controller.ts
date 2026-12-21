import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  Post,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/domain-error.mapper';
import {
  PAYMENT_EVENT_VERIFIER,
  type PaymentEventVerifier,
} from '../../../payment-gateway/domain/payment-event';
import { HandlePaymentEventUseCase } from '../../application/handle-payment-event.use-case';

/**
 * Receives the gateway's events. Any answer other than 200 makes the gateway
 * retry, so a verified event is always acknowledged, even when it changes
 * nothing; a body that fails verification answers 400. Not rate limited:
 * the gateway sends from few addresses, and the checksum already rejects
 * forged events.
 */
@SkipThrottle()
@Controller('webhooks')
export class PaymentEventsController {
  private readonly logger = new Logger(PaymentEventsController.name);

  constructor(
    @Inject(PAYMENT_EVENT_VERIFIER)
    private readonly verifier: PaymentEventVerifier,
    private readonly handlePaymentEvent: HandlePaymentEventUseCase,
  ) {}

  @Post('payments')
  @HttpCode(HttpStatus.OK)
  async receive(
    @Body() body: unknown,
    @Headers('x-event-checksum') checksum: string | undefined,
  ): Promise<{ received: true }> {
    const verified = this.verifier.verify(body, checksum);
    if (!verified.ok) {
      this.logger.warn(`Rejected payment event: ${verified.error.code}`);
    }
    const event = unwrapOrThrow(verified);
    const outcome = unwrapOrThrow(await this.handlePaymentEvent.execute(event));
    // The outcome and the event name only: no personal or card data.
    this.logger.log(
      `Payment event ${event.type === 'ignored' ? event.name : event.type}: ${outcome}`,
    );
    return { received: true };
  }
}

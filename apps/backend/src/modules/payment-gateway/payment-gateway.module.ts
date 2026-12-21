import { Module } from '@nestjs/common';
import { provideUseCase } from '../../shared/infrastructure/provide-use-case';
import { GetCardEncryptionKeyUseCase } from './application/get-card-encryption-key.use-case';
import { GetPaymentTermsUseCase } from './application/get-payment-terms.use-case';
import { PAYMENT_EVENT_VERIFIER } from './domain/payment-event';
import { PAYMENT_GATEWAY } from './domain/payment-gateway.port';
import {
  FETCH,
  type Fetch,
  GatewayHttpClient,
} from './infrastructure/gateways/gateway-http.client';
import { GatewayEventVerifier } from './infrastructure/gateways/gateway-event.verifier';
import { HttpPaymentGateway } from './infrastructure/gateways/http-payment-gateway';
import { CardEncryptionKeyController } from './infrastructure/http/card-encryption-key.controller';
import { PaymentTermsController } from './infrastructure/http/payment-terms.controller';

/**
 * The external payment gateway (sandbox): calls behind `PAYMENT_GATEWAY` and
 * incoming events behind `PAYMENT_EVENT_VERIFIER`, plus what the checkout
 * needs from the gateway and the browser cannot read itself (CORS): the
 * contracts to accept and the key that encrypts the card.
 */
@Module({
  controllers: [PaymentTermsController, CardEncryptionKeyController],
  providers: [
    {
      provide: FETCH,
      useValue: ((input, init) => fetch(input, init)) as Fetch,
    },
    GatewayHttpClient,
    { provide: PAYMENT_GATEWAY, useClass: HttpPaymentGateway },
    { provide: PAYMENT_EVENT_VERIFIER, useClass: GatewayEventVerifier },
    provideUseCase(GetPaymentTermsUseCase, [PAYMENT_GATEWAY]),
    provideUseCase(GetCardEncryptionKeyUseCase, [PAYMENT_GATEWAY]),
  ],
  exports: [PAYMENT_GATEWAY, PAYMENT_EVENT_VERIFIER],
})
export class PaymentGatewayModule {}

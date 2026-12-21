import { Module } from '@nestjs/common';
import { PAYMENT_EVENT_VERIFIER } from './domain/payment-event';
import { PAYMENT_GATEWAY } from './domain/payment-gateway.port';
import {
  FETCH,
  type Fetch,
  GatewayHttpClient,
} from './infrastructure/gateways/gateway-http.client';
import { GatewayEventVerifier } from './infrastructure/gateways/gateway-event.verifier';
import { HttpPaymentGateway } from './infrastructure/gateways/http-payment-gateway';

/**
 * The external payment gateway (sandbox): calls behind `PAYMENT_GATEWAY` and
 * incoming events behind `PAYMENT_EVENT_VERIFIER`.
 */
@Module({
  providers: [
    {
      provide: FETCH,
      useValue: ((input, init) => fetch(input, init)) as Fetch,
    },
    GatewayHttpClient,
    { provide: PAYMENT_GATEWAY, useClass: HttpPaymentGateway },
    { provide: PAYMENT_EVENT_VERIFIER, useClass: GatewayEventVerifier },
  ],
  exports: [PAYMENT_GATEWAY, PAYMENT_EVENT_VERIFIER],
})
export class PaymentGatewayModule {}

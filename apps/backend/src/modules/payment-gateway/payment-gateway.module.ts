import { Module } from '@nestjs/common';
import { PAYMENT_GATEWAY } from './domain/payment-gateway.port';
import {
  FETCH,
  type Fetch,
  GatewayHttpClient,
} from './infrastructure/gateways/gateway-http.client';
import { HttpPaymentGateway } from './infrastructure/gateways/http-payment-gateway';

/** The external payment gateway (sandbox), behind `PAYMENT_GATEWAY`. */
@Module({
  providers: [
    {
      provide: FETCH,
      useValue: ((input, init) => fetch(input, init)) as Fetch,
    },
    GatewayHttpClient,
    { provide: PAYMENT_GATEWAY, useClass: HttpPaymentGateway },
  ],
  exports: [PAYMENT_GATEWAY],
})
export class PaymentGatewayModule {}

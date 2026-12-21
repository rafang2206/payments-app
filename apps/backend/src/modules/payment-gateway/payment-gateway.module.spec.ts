import { Test } from '@nestjs/testing';
import { AppConfig } from '../../shared/infrastructure/config/app-config.service';
import { PAYMENT_GATEWAY } from './domain/payment-gateway.port';
import { gatewayConfig } from '../../../test/fixtures/payment-gateway';
import { HttpPaymentGateway } from './infrastructure/gateways/http-payment-gateway';
import { PaymentGatewayModule } from './payment-gateway.module';

describe('PaymentGatewayModule', () => {
  it('binds the port to the HTTP adapter using the global fetch', async () => {
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new TypeError('offline'));
    const moduleRef = await Test.createTestingModule({
      imports: [PaymentGatewayModule],
    })
      .useMocker((token) => (token === AppConfig ? gatewayConfig : undefined))
      .compile();

    const gateway = moduleRef.get<HttpPaymentGateway>(PAYMENT_GATEWAY);
    const result = await gateway.findTransaction('1');

    expect(gateway).toBeInstanceOf(HttpPaymentGateway);
    expect(result.ok).toBe(false);
    expect(fetchSpy).toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

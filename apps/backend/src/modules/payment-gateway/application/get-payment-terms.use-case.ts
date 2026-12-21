import { DomainError } from '../../../shared/domain/domain-error';
import { Result } from '../../../shared/domain/result';
import {
  AcceptanceTokens,
  PaymentGatewayPort,
} from '../domain/payment-gateway.port';

/**
 * The gateway's contracts the buyer must accept before paying, each with the
 * token that proves it and the link to its text. The browser cannot ask the
 * gateway for them itself (it does not allow that call cross-origin), so the
 * checkout gets them here.
 */
export class GetPaymentTermsUseCase {
  constructor(private readonly gateway: PaymentGatewayPort) {}

  execute(): Promise<Result<AcceptanceTokens, DomainError>> {
    return this.gateway.getAcceptanceTokens();
  }
}

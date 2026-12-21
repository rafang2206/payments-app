import { DomainError } from '../../../shared/domain/domain-error';
import { Result } from '../../../shared/domain/result';
import { PaymentGatewayPort } from '../domain/payment-gateway.port';

/**
 * The gateway's public key that the browser encrypts the card with. The
 * browser cannot read it from the gateway itself (that answer has no CORS
 * headers), so the checkout gets it here. The card is still encrypted in the
 * browser and sent straight to the gateway: it never reaches this server.
 */
export class GetCardEncryptionKeyUseCase {
  constructor(private readonly gateway: PaymentGatewayPort) {}

  execute(): Promise<Result<string, DomainError>> {
    return this.gateway.getCardEncryptionKey();
  }
}

import { Controller, Get } from '@nestjs/common';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/domain-error.mapper';
import { GetCardEncryptionKeyUseCase } from '../../application/get-card-encryption-key.use-case';

/** The gateway's public key, as the API returns it. */
export class CardEncryptionKeyResponse {
  /** RSA public key (PEM) to encrypt the card with, in the browser. */
  publicKey: string;

  static from(publicKey: string): CardEncryptionKeyResponse {
    return Object.assign(new CardEncryptionKeyResponse(), { publicKey });
  }
}

/** The key the browser encrypts the card with before tokenizing it. */
@Controller('card-encryption-key')
export class CardEncryptionKeyController {
  constructor(
    private readonly getCardEncryptionKey: GetCardEncryptionKeyUseCase,
  ) {}

  @Get()
  async find(): Promise<CardEncryptionKeyResponse> {
    return CardEncryptionKeyResponse.from(
      unwrapOrThrow(await this.getCardEncryptionKey.execute()),
    );
  }
}

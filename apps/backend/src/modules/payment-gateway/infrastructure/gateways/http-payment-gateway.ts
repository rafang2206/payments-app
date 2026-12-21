import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { ExternalServiceError } from '../../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../../shared/domain/result';
import { AppConfig } from '../../../../shared/infrastructure/config/app-config.service';
import { paymentGatewayInvalidResponse } from '../../domain/payment-gateway.errors';
import {
  AcceptanceTokens,
  CardPaymentRequest,
  GatewayTransaction,
  PaymentGatewayPort,
} from '../../domain/payment-gateway.port';
import { GatewayHttpClient } from './gateway-http.client';
import {
  merchantResponseSchema,
  tokenizationKeyResponseSchema,
  transactionResponseSchema,
} from './gateway.schemas';
import { integritySignature } from './integrity-signature';

const parse =
  <S extends z.ZodType>(schema: S) =>
  (body: unknown): Result<z.infer<S>, ExternalServiceError> => {
    const parsed = schema.safeParse(body);
    return parsed.success
      ? ok(parsed.data)
      : fail(paymentGatewayInvalidResponse());
  };

const toTransaction = ({
  data,
}: z.infer<typeof transactionResponseSchema>): GatewayTransaction => ({
  id: data.id,
  reference: data.reference,
  status: data.status,
  statusMessage: data.status_message ?? null,
});

/**
 * `PaymentGatewayPort` over the gateway's REST API. The public key reads the
 * merchant's contracts; the private key and the integrity secret are used
 * only here, on the server.
 */
@Injectable()
export class HttpPaymentGateway implements PaymentGatewayPort {
  private readonly publicKey: string;
  private readonly privateKey: string;
  private readonly integritySecret: string;

  constructor(
    private readonly http: GatewayHttpClient,
    config: AppConfig,
  ) {
    ({
      publicKey: this.publicKey,
      privateKey: this.privateKey,
      integritySecret: this.integritySecret,
    } = config.paymentGateway);
  }

  async getAcceptanceTokens(): Promise<
    Result<AcceptanceTokens, ExternalServiceError>
  > {
    const sent = await this.http.send({
      operation: 'getAcceptanceTokens',
      method: 'GET',
      path: '/merchants/info',
      headers: { 'x-merchant-public-key': this.publicKey },
    });
    return sent.flatMap(parse(merchantResponseSchema)).map(({ data }) => ({
      endUserPolicy: {
        token: data.presigned_acceptance.acceptance_token,
        permalink: data.presigned_acceptance.permalink,
      },
      personalDataAuth: {
        token: data.presigned_personal_data_auth.acceptance_token,
        permalink: data.presigned_personal_data_auth.permalink,
      },
    }));
  }

  async getCardEncryptionKey(): Promise<Result<string, ExternalServiceError>> {
    const sent = await this.http.send({
      operation: 'getCardEncryptionKey',
      method: 'GET',
      path: '/tokens/keys/tokenization',
      headers: { authorization: `Bearer ${this.publicKey}` },
    });
    return sent
      .flatMap(parse(tokenizationKeyResponseSchema))
      .map(({ data }) => data.publicKey);
  }

  async createCardPayment(
    request: CardPaymentRequest,
  ): Promise<Result<GatewayTransaction, ExternalServiceError>> {
    const sent = await this.http.send({
      operation: 'createTransaction',
      method: 'POST',
      path: '/transactions',
      headers: this.privateAuth(),
      body: this.toTransactionBody(request),
    });
    return sent.flatMap(parse(transactionResponseSchema)).map(toTransaction);
  }

  async findTransaction(
    id: string,
  ): Promise<Result<GatewayTransaction, ExternalServiceError>> {
    const sent = await this.http.send({
      operation: 'findTransaction',
      method: 'GET',
      path: `/transactions/${encodeURIComponent(id)}`,
      headers: this.privateAuth(),
    });
    return sent.flatMap(parse(transactionResponseSchema)).map(toTransaction);
  }

  private privateAuth(): Record<string, string> {
    return { authorization: `Bearer ${this.privateKey}` };
  }

  private toTransactionBody(request: CardPaymentRequest) {
    const { customer, shippingAddress } = request;
    return {
      reference: request.reference,
      amount_in_cents: request.amountInCents,
      currency: request.currency,
      signature: integritySignature(request, this.integritySecret),
      customer_email: request.customerEmail,
      acceptance_token: request.acceptanceToken,
      accept_personal_auth: request.personalDataAuthToken,
      payment_method: {
        type: 'CARD',
        token: request.cardToken,
        installments: request.installments,
      },
      ...(customer && {
        customer_data: {
          full_name: customer.fullName,
          phone_number: customer.phoneNumber,
        },
      }),
      ...(shippingAddress && {
        shipping_address: {
          address_line_1: shippingAddress.address,
          city: shippingAddress.city,
          region: shippingAddress.region,
          country: shippingAddress.country,
          name: shippingAddress.recipientName,
          phone_number: shippingAddress.phoneNumber,
          ...(shippingAddress.postalCode !== null && {
            postal_code: shippingAddress.postalCode,
          }),
        },
      }),
    };
  }
}

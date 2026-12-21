import { ExternalServiceError } from '../../../shared/domain/domain-error';
import { Result } from '../../../shared/domain/result';
import { TransactionStatus } from '../../transactions/domain/transaction';

/** Injection token of the `PaymentGatewayPort`. */
export const PAYMENT_GATEWAY = Symbol('PaymentGatewayPort');

/** A contract the buyer must accept before paying, signed by the gateway. */
export interface AcceptanceToken {
  token: string;
  /** Link to the contract's text, to show next to its checkbox. */
  permalink: string;
}

export interface AcceptanceTokens {
  /** The gateway's end-user policy. */
  endUserPolicy: AcceptanceToken;
  /** The authorisation to process personal data. */
  personalDataAuth: AcceptanceToken;
}

export interface CardPaymentRequest {
  /** Our transaction's unique reference. */
  reference: string;
  amountInCents: number;
  currency: string;
  customerEmail: string;
  /**
   * The card token created in the browser. It is forwarded once and never
   * stored or logged.
   */
  cardToken: string;
  installments: number;
  /** `endUserPolicy.token` that the buyer accepted. */
  acceptanceToken: string;
  /** `personalDataAuth.token` that the buyer accepted. */
  personalDataAuthToken: string;
  customer?: { fullName: string; phoneNumber: string };
  shippingAddress?: {
    address: string;
    city: string;
    region: string;
    /** ISO 3166-1 alpha-2, e.g. `CO`. */
    country: string;
    postalCode: string | null;
    recipientName: string;
    phoneNumber: string;
  };
}

/** A transaction as the gateway reports it. */
export interface GatewayTransaction {
  /** The gateway's id: our `Transaction.externalId`. */
  id: string;
  reference: string;
  status: TransactionStatus;
  /** The gateway's explanation of the status, e.g. why it was declined. */
  statusMessage: string | null;
}

/**
 * The external payment gateway, in its sandbox. Every failure (network,
 * timeout, rejection, unexpected answer) arrives as an `ExternalServiceError`
 * in the failure rail; nothing is thrown.
 */
export interface PaymentGatewayPort {
  getAcceptanceTokens(): Promise<
    Result<AcceptanceTokens, ExternalServiceError>
  >;
  /**
   * The gateway's RSA public key (PEM) that the browser encrypts the card
   * with before tokenizing it. Public by design.
   */
  getCardEncryptionKey(): Promise<Result<string, ExternalServiceError>>;
  /**
   * Sends a card payment. The gateway answers `PENDING` and settles it
   * asynchronously: follow it with `findTransaction`.
   */
  createCardPayment(
    request: CardPaymentRequest,
  ): Promise<Result<GatewayTransaction, ExternalServiceError>>;
  findTransaction(
    id: string,
  ): Promise<Result<GatewayTransaction, ExternalServiceError>>;
}

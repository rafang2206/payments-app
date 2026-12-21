import { CURRENCY } from '../../../../shared/domain/currency';
import { DeliveryResponse } from '../../../deliveries/infrastructure/http/delivery.response';
import { PurchaseQuote } from '../../application/quote-purchase.use-case';
import { PendingPurchase } from '../../domain/checkout';
import { PaymentOutcome } from '../../domain/payment';
import { TransactionStatus } from '../../domain/transaction';

/** The amounts the server computed, in cents of COP. */
export class TransactionAmountsResponse {
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
}

/** What a purchase would cost, before it is created. Nothing is reserved. */
export class PurchaseQuoteResponse {
  productId: string;
  quantity: number;
  currency: string;
  unitPriceInCents: number;
  amounts: TransactionAmountsResponse;

  static from(quote: PurchaseQuote): PurchaseQuoteResponse {
    return Object.assign(new PurchaseQuoteResponse(), {
      productId: quote.productId,
      quantity: quote.quantity,
      currency: CURRENCY,
      unitPriceInCents: quote.unitPriceInCents,
      amounts: { ...quote.amounts },
    });
  }
}

/** A purchase with its amounts, reservation and delivery. */
export class TransactionResponse {
  id: string;
  reference: string;
  status: TransactionStatus;
  /** The gateway's explanation of a final status, e.g. why it was declined. */
  statusMessage: string | null;
  productId: string;
  customerId: string;
  quantity: number;
  currency: string;
  amounts: TransactionAmountsResponse;
  /**
   * Whether the payment was sent, or is being sent, to the gateway. While it
   * is `false` nothing was charged, and the purchase can still be paid.
   */
  paymentSent: boolean;
  /** Until when the units stay reserved if the payment is not sent. */
  reservationExpiresAt: string;
  delivery: DeliveryResponse;
  createdAt: string;
  updatedAt: string;

  static from({
    transaction,
    reservation,
    delivery,
  }: PendingPurchase): TransactionResponse {
    return Object.assign(new TransactionResponse(), {
      id: transaction.id,
      reference: transaction.reference,
      status: transaction.status,
      statusMessage: transaction.statusMessage,
      productId: transaction.productId,
      customerId: transaction.customerId,
      quantity: transaction.quantity,
      currency: CURRENCY,
      amounts: {
        productAmountInCents: transaction.productAmountInCents,
        baseFeeInCents: transaction.baseFeeInCents,
        deliveryFeeInCents: transaction.deliveryFeeInCents,
        totalInCents: transaction.totalInCents,
      },
      paymentSent: transaction.wasSentToGateway,
      reservationExpiresAt: reservation.expiresAt.toISOString(),
      delivery: DeliveryResponse.from(delivery),
      createdAt: transaction.createdAt.toISOString(),
      updatedAt: transaction.updatedAt.toISOString(),
    });
  }
}

/** The result of `POST /transactions/:id/payment`. */
export class PaymentResponse {
  transactionId: string;
  reference: string;
  /** The gateway's id for this payment. */
  externalId: string;
  /** The stored status; `PENDING` if the gateway had not settled yet. */
  status: TransactionStatus;
  statusMessage: string | null;
  totalInCents: number;
  currency: string;

  static from(outcome: PaymentOutcome): PaymentResponse {
    const { transaction } = outcome.purchase;
    return Object.assign(new PaymentResponse(), {
      transactionId: transaction.id,
      reference: transaction.reference,
      externalId: outcome.externalId,
      status: outcome.status,
      statusMessage: outcome.statusMessage,
      totalInCents: transaction.totalInCents,
      currency: CURRENCY,
    });
  }
}

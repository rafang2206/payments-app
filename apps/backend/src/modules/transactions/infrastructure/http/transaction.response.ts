import { CURRENCY } from '../../../../shared/domain/currency';
import { DeliveryResponse } from '../../../deliveries/infrastructure/http/delivery.response';
import { PendingPurchase } from '../../domain/checkout';
import { TransactionStatus } from '../../domain/transaction';

/** The amounts the server computed, in cents of COP. */
export class TransactionAmountsResponse {
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
}

/** A newly opened purchase, as `POST /transactions` returns it. */
export class CreatedTransactionResponse {
  id: string;
  reference: string;
  status: TransactionStatus;
  productId: string;
  customerId: string;
  quantity: number;
  currency: string;
  amounts: TransactionAmountsResponse;
  /** Until when the units stay reserved if the payment is not sent. */
  reservationExpiresAt: string;
  delivery: DeliveryResponse;
  createdAt: string;

  static from({
    transaction,
    reservation,
    delivery,
  }: PendingPurchase): CreatedTransactionResponse {
    return Object.assign(new CreatedTransactionResponse(), {
      id: transaction.id,
      reference: transaction.reference,
      status: transaction.status,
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
      reservationExpiresAt: reservation.expiresAt.toISOString(),
      delivery: DeliveryResponse.from(delivery),
      createdAt: transaction.createdAt.toISOString(),
    });
  }
}

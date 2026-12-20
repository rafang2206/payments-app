import { ValidationError } from '../../../shared/domain/domain-error';
import { positiveInteger } from '../../../shared/domain/guards';
import { fail, ok, Result } from '../../../shared/domain/result';

export const StockReservationStatus = {
  /** Units are set aside and the payment has no final status yet. */
  Active: 'ACTIVE',
  /** The payment was approved and the units left the stock. */
  Consumed: 'CONSUMED',
  /** The payment failed or the reservation expired; the units are free again. */
  Released: 'RELEASED',
} as const;

export type StockReservationStatus =
  (typeof StockReservationStatus)[keyof typeof StockReservationStatus];

export interface StockReservationProps {
  id: string;
  productId: string;
  transactionId: string;
  quantity: number;
  status: StockReservationStatus;
  /** When an `ACTIVE` reservation whose payment was never sent is released. */
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

/** Units of a product set aside for one transaction. */
export class StockReservation {
  readonly id: string;
  readonly productId: string;
  readonly transactionId: string;
  readonly quantity: number;
  readonly status: StockReservationStatus;
  readonly expiresAt: Date;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  private constructor(props: StockReservationProps) {
    this.id = props.id;
    this.productId = props.productId;
    this.transactionId = props.transactionId;
    this.quantity = props.quantity;
    this.status = props.status;
    this.expiresAt = props.expiresAt;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  /** Builds a reservation, checking every invariant. */
  static create(
    props: StockReservationProps,
  ): Result<StockReservation, ValidationError> {
    return positiveInteger('quantity', props.quantity).flatMap((quantity) =>
      props.expiresAt <= props.createdAt
        ? fail(
            new ValidationError(
              'INVALID_EXPIRES_AT',
              'expiresAt must be later than createdAt',
            ),
          )
        : ok(new StockReservation({ ...props, quantity })),
    );
  }

  /** Rebuilds a reservation that was already valid when it was stored. */
  static restore(props: StockReservationProps): StockReservation {
    return new StockReservation(props);
  }

  /** Whether the reservation is still holding units past its deadline. */
  isExpiredAt(now: Date): boolean {
    return (
      this.status === StockReservationStatus.Active && this.expiresAt <= now
    );
  }
}

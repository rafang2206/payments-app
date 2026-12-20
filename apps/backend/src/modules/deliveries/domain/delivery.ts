import { ValidationError } from '../../../shared/domain/domain-error';
import { nonEmptyText } from '../../../shared/domain/guards';
import { combine, ok, Result } from '../../../shared/domain/result';

export const DeliveryStatus = {
  /** Waiting for the payment. */
  Pending: 'PENDING',
  /** The payment was approved and the order is assigned for shipping. */
  Assigned: 'ASSIGNED',
  /** The payment failed; nothing will be shipped. */
  Cancelled: 'CANCELLED',
} as const;

export type DeliveryStatus =
  (typeof DeliveryStatus)[keyof typeof DeliveryStatus];

export interface DeliveryProps {
  id: string;
  transactionId: string;
  address: string;
  city: string;
  region: string;
  /** Optional: not every Colombian address uses one. */
  postalCode: string | null;
  status: DeliveryStatus;
  createdAt: Date;
  updatedAt: Date;
}

/** Where and how the product of a transaction is shipped. */
export class Delivery {
  readonly id: string;
  readonly transactionId: string;
  readonly address: string;
  readonly city: string;
  readonly region: string;
  readonly postalCode: string | null;
  readonly status: DeliveryStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  private constructor(props: DeliveryProps) {
    this.id = props.id;
    this.transactionId = props.transactionId;
    this.address = props.address;
    this.city = props.city;
    this.region = props.region;
    this.postalCode = props.postalCode;
    this.status = props.status;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  /** Builds a delivery, checking and trimming every field. */
  static create(props: DeliveryProps): Result<Delivery, ValidationError> {
    const postalCode =
      props.postalCode === null || props.postalCode.trim() === ''
        ? ok<string | null, ValidationError>(null)
        : nonEmptyText('postalCode', props.postalCode, 12);

    return combine([
      nonEmptyText('address', props.address, 200),
      nonEmptyText('city', props.city, 80),
      nonEmptyText('region', props.region, 80),
      postalCode,
    ] as const).map(
      ([address, city, region, normalisedPostalCode]) =>
        new Delivery({
          ...props,
          address,
          city,
          region,
          postalCode: normalisedPostalCode,
        }),
    );
  }

  /** Rebuilds a delivery that was already valid when it was stored. */
  static restore(props: DeliveryProps): Delivery {
    return new Delivery(props);
  }
}

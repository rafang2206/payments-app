import {
  ConflictError,
  ValidationError,
} from '../../../shared/domain/domain-error';
import { nonEmptyText } from '../../../shared/domain/guards';
import { combine, fail, ok, Result } from '../../../shared/domain/result';
import { deliveryNotEditable } from './delivery.errors';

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

/** Fields of the address that can be corrected; absent ones stay as they are. */
export interface DeliveryAddressChanges {
  address?: string;
  city?: string;
  region?: string;
  postalCode?: string | null;
}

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

  /** Whether the address can still be corrected: only before the payment ends. */
  get isEditable(): boolean {
    return this.status === DeliveryStatus.Pending;
  }

  /**
   * Returns a copy with the address corrected, or `DELIVERY_NOT_EDITABLE` once
   * the payment has a final status.
   */
  changeAddress(
    changes: DeliveryAddressChanges,
    now: Date,
  ): Result<Delivery, ValidationError | ConflictError> {
    if (!this.isEditable) {
      return fail(deliveryNotEditable(this.id));
    }
    return Delivery.create({
      id: this.id,
      transactionId: this.transactionId,
      address: changes.address ?? this.address,
      city: changes.city ?? this.city,
      region: changes.region ?? this.region,
      // `null` removes the postal code; only a missing key keeps it.
      postalCode:
        changes.postalCode === undefined ? this.postalCode : changes.postalCode,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: now,
    });
  }
}

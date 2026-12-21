import { Delivery, DeliveryStatus } from '../../domain/delivery';

/** A delivery as the API returns it. */
export class DeliveryResponse {
  id: string;
  transactionId: string;
  address: string;
  city: string;
  region: string;
  postalCode: string | null;
  status: DeliveryStatus;
  /** Whether `PATCH` can still change the address. */
  editable: boolean;
  createdAt: string;
  updatedAt: string;

  static from(delivery: Delivery): DeliveryResponse {
    return Object.assign(new DeliveryResponse(), {
      id: delivery.id,
      transactionId: delivery.transactionId,
      address: delivery.address,
      city: delivery.city,
      region: delivery.region,
      postalCode: delivery.postalCode,
      status: delivery.status,
      editable: delivery.isEditable,
      createdAt: delivery.createdAt.toISOString(),
      updatedAt: delivery.updatedAt.toISOString(),
    });
  }
}

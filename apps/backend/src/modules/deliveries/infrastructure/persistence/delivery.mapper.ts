import { Delivery } from '../../domain/delivery';
import { DeliveryOrmEntity } from './delivery.orm-entity';

/** Converts between the domain entity and its database row. */
export const DeliveryMapper = {
  toDomain(row: DeliveryOrmEntity): Delivery {
    return Delivery.restore({
      id: row.id,
      transactionId: row.transactionId,
      address: row.address,
      city: row.city,
      region: row.region,
      postalCode: row.postalCode,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  },

  toPersistence(delivery: Delivery): DeliveryOrmEntity {
    const row = new DeliveryOrmEntity();
    row.id = delivery.id;
    row.transactionId = delivery.transactionId;
    row.address = delivery.address;
    row.city = delivery.city;
    row.region = delivery.region;
    row.postalCode = delivery.postalCode;
    row.status = delivery.status;
    row.createdAt = delivery.createdAt;
    row.updatedAt = delivery.updatedAt;
    return row;
  },
};

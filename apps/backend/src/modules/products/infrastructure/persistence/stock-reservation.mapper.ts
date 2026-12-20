import { StockReservation } from '../../domain/stock-reservation';
import { StockReservationOrmEntity } from './stock-reservation.orm-entity';

/** Converts between the domain entity and its database row. */
export const StockReservationMapper = {
  toDomain(row: StockReservationOrmEntity): StockReservation {
    return StockReservation.restore({
      id: row.id,
      productId: row.productId,
      transactionId: row.transactionId,
      quantity: row.quantity,
      status: row.status,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  },

  toPersistence(stockReservation: StockReservation): StockReservationOrmEntity {
    const row = new StockReservationOrmEntity();
    row.id = stockReservation.id;
    row.productId = stockReservation.productId;
    row.transactionId = stockReservation.transactionId;
    row.quantity = stockReservation.quantity;
    row.status = stockReservation.status;
    row.expiresAt = stockReservation.expiresAt;
    row.createdAt = stockReservation.createdAt;
    row.updatedAt = stockReservation.updatedAt;
    return row;
  },
};

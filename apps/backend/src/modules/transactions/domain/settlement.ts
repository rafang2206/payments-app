import { DeliveryStatus } from '../../deliveries/domain/delivery';
import { StockReservationStatus } from '../../products/domain/stock-reservation';
import { TransactionStatus } from './transaction';

/** A status in which the payment is over. */
export type FinalTransactionStatus = Exclude<
  TransactionStatus,
  typeof TransactionStatus.Pending
>;

/** What finalizing a purchase does to its reservation, stock and delivery. */
export interface Settlement {
  status: FinalTransactionStatus;
  reservation:
    | typeof StockReservationStatus.Consumed
    | typeof StockReservationStatus.Released;
  /**
   * `true` lowers `stock` and `reservedStock` together (the units are sold);
   * `false` only lowers `reservedStock` (the units are free again).
   */
  reducesStock: boolean;
  delivery: typeof DeliveryStatus.Assigned | typeof DeliveryStatus.Cancelled;
}

export function isFinalStatus(
  status: TransactionStatus,
): status is FinalTransactionStatus {
  return status !== TransactionStatus.Pending;
}

/**
 * Only an approved payment sells the units and ships them. A declined,
 * failed or voided one releases the reservation and cancels the delivery;
 * the `stock` never changes then.
 */
export function settlementFor(status: FinalTransactionStatus): Settlement {
  return status === TransactionStatus.Approved
    ? {
        status,
        reservation: StockReservationStatus.Consumed,
        reducesStock: true,
        delivery: DeliveryStatus.Assigned,
      }
    : {
        status,
        reservation: StockReservationStatus.Released,
        reducesStock: false,
        delivery: DeliveryStatus.Cancelled,
      };
}

import { Delivery } from '../../deliveries/domain/delivery';
import { StockReservation } from '../../products/domain/stock-reservation';
import { CheckoutFees, Transaction } from './transaction';

/** Injection token of the `CheckoutSettings`. */
export const CHECKOUT_SETTINGS = Symbol('CheckoutSettings');

/** Values of the checkout that come from the configuration. */
export interface CheckoutSettings {
  fees: CheckoutFees;
  /** Minutes a reservation lasts if the payment is never sent. */
  reservationTtlMinutes: number;
}

/** Everything a new purchase stores, at once. */
export interface PendingPurchase {
  transaction: Transaction;
  reservation: StockReservation;
  delivery: Delivery;
}

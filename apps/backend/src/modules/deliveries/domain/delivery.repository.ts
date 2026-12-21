import { UnexpectedError } from '../../../shared/domain/domain-error';
import { Result } from '../../../shared/domain/result';
import { Delivery } from './delivery';

/** Injection token of the `DeliveryRepository` port. */
export const DELIVERY_REPOSITORY = Symbol('DeliveryRepository');

export interface DeliveryRepository {
  findById(id: string): Promise<Result<Delivery | null, UnexpectedError>>;
  /**
   * Saves the new address only if the delivery and its transaction are still
   * `PENDING`, in one statement. `false` means the payment reached a final
   * status in the meantime and nothing was saved.
   */
  updateAddressIfPending(
    delivery: Delivery,
  ): Promise<Result<boolean, UnexpectedError>>;
}

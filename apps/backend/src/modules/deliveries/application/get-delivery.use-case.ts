import { DomainError } from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { Delivery } from '../domain/delivery';
import { deliveryNotFound } from '../domain/delivery.errors';
import { DeliveryRepository } from '../domain/delivery.repository';

/** One delivery, or `DELIVERY_NOT_FOUND`. */
export class GetDeliveryUseCase {
  constructor(private readonly deliveries: DeliveryRepository) {}

  async execute(id: string): Promise<Result<Delivery, DomainError>> {
    const found = await this.deliveries.findById(id);
    return found.flatMap((delivery) =>
      delivery ? ok(delivery) : fail(deliveryNotFound(id)),
    );
  }
}

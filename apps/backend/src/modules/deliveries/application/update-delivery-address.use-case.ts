import { Clock } from '../../../shared/domain/clock';
import { DomainError } from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { Delivery, DeliveryAddressChanges } from '../domain/delivery';
import { deliveryNotEditable } from '../domain/delivery.errors';
import { DeliveryRepository } from '../domain/delivery.repository';
import { GetDeliveryUseCase } from './get-delivery.use-case';

/**
 * Corrects the shipping address while the transaction is still `PENDING`.
 * Fails with `DELIVERY_NOT_FOUND`, a `ValidationError` for an invalid field,
 * or `DELIVERY_NOT_EDITABLE` once the payment has a final status.
 */
export class UpdateDeliveryAddressUseCase {
  private readonly getDelivery: GetDeliveryUseCase;

  constructor(
    private readonly deliveries: DeliveryRepository,
    private readonly clock: Clock,
  ) {
    this.getDelivery = new GetDeliveryUseCase(deliveries);
  }

  async execute(
    id: string,
    changes: DeliveryAddressChanges,
  ): Promise<Result<Delivery, DomainError>> {
    const found = await this.getDelivery.execute(id);
    const changed = found.flatMap((delivery) =>
      delivery.changeAddress(changes, this.clock.now()),
    );
    return changed.flatMapAsync(async (delivery) => {
      const saved = await this.deliveries.updateAddressIfPending(delivery);
      return saved.flatMap((updated) =>
        updated ? ok(delivery) : fail(deliveryNotEditable(id)),
      );
    });
  }
}

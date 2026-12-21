import { HttpStatus } from '@nestjs/common';
import { deliveryProps, IDS } from '../../../../../test/fixtures/entities';
import { ConflictError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { GetDeliveryUseCase } from '../../application/get-delivery.use-case';
import { UpdateDeliveryAddressUseCase } from '../../application/update-delivery-address.use-case';
import { Delivery } from '../../domain/delivery';
import { DeliveriesController } from './deliveries.controller';

const delivery = Delivery.restore(deliveryProps());

const setup = () => {
  const getDelivery = { execute: jest.fn() };
  const updateDeliveryAddress = { execute: jest.fn() };
  const controller = new DeliveriesController(
    getDelivery as unknown as GetDeliveryUseCase,
    updateDeliveryAddress as unknown as UpdateDeliveryAddressUseCase,
  );
  return { controller, getDelivery, updateDeliveryAddress };
};

describe('DeliveriesController', () => {
  it('returns one delivery and whether it can still change', async () => {
    const { controller, getDelivery } = setup();
    getDelivery.execute.mockResolvedValue(ok(delivery));

    await expect(controller.findOne(IDS.delivery)).resolves.toEqual({
      id: IDS.delivery,
      transactionId: IDS.transaction,
      address: delivery.address,
      city: delivery.city,
      region: delivery.region,
      postalCode: delivery.postalCode,
      status: 'PENDING',
      editable: true,
      createdAt: delivery.createdAt.toISOString(),
      updatedAt: delivery.updatedAt.toISOString(),
    });
  });

  it('corrects the address', async () => {
    const { controller, updateDeliveryAddress } = setup();
    updateDeliveryAddress.execute.mockResolvedValue(ok(delivery));

    await expect(
      controller.updateAddress(IDS.delivery, { city: 'Medellín' }),
    ).resolves.toMatchObject({ id: IDS.delivery });
    expect(updateDeliveryAddress.execute).toHaveBeenCalledWith(IDS.delivery, {
      city: 'Medellín',
    });
  });

  it('answers 409 once the delivery cannot change', async () => {
    const { controller, updateDeliveryAddress } = setup();
    updateDeliveryAddress.execute.mockResolvedValue(
      fail(new ConflictError('DELIVERY_NOT_EDITABLE', 'Not editable')),
    );

    await expect(
      controller.updateAddress(IDS.delivery, { city: 'Cali' }),
    ).rejects.toMatchObject({ status: HttpStatus.CONFLICT });
  });
});

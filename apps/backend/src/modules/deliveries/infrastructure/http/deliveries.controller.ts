import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/domain-error.mapper';
import { uuidParam } from '../../../../shared/infrastructure/http/uuid-param.pipe';
import { GetDeliveryUseCase } from '../../application/get-delivery.use-case';
import { UpdateDeliveryAddressUseCase } from '../../application/update-delivery-address.use-case';
import { DeliveryResponse } from './delivery.response';
import {
  type UpdateDeliveryAddressBody,
  updateDeliveryAddressSchema,
} from './delivery.schemas';

const deliveryId = uuidParam('INVALID_DELIVERY_ID');

@Controller('deliveries')
export class DeliveriesController {
  constructor(
    private readonly getDelivery: GetDeliveryUseCase,
    private readonly updateDeliveryAddress: UpdateDeliveryAddressUseCase,
  ) {}

  @Get(':id')
  async findOne(
    @Param('id', deliveryId) id: string,
  ): Promise<DeliveryResponse> {
    return DeliveryResponse.from(
      unwrapOrThrow(await this.getDelivery.execute(id)),
    );
  }

  /** Corrects the address; 409 once the payment has a final status. */
  @Patch(':id')
  async updateAddress(
    @Param('id', deliveryId) id: string,
    @Body({ schema: updateDeliveryAddressSchema })
    body: UpdateDeliveryAddressBody,
  ): Promise<DeliveryResponse> {
    return DeliveryResponse.from(
      unwrapOrThrow(await this.updateDeliveryAddress.execute(id, body)),
    );
  }
}

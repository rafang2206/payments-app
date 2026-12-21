import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CLOCK } from '../../shared/domain/clock';
import { provideUseCase } from '../../shared/infrastructure/provide-use-case';
import { GetDeliveryUseCase } from './application/get-delivery.use-case';
import { UpdateDeliveryAddressUseCase } from './application/update-delivery-address.use-case';
import { DELIVERY_REPOSITORY } from './domain/delivery.repository';
import { DeliveriesController } from './infrastructure/http/deliveries.controller';
import { DeliveryOrmEntity } from './infrastructure/persistence/delivery.orm-entity';
import { TypeOrmDeliveryRepository } from './infrastructure/persistence/typeorm-delivery.repository';

/** Shipping details of each purchase. */
@Module({
  imports: [TypeOrmModule.forFeature([DeliveryOrmEntity])],
  controllers: [DeliveriesController],
  providers: [
    { provide: DELIVERY_REPOSITORY, useClass: TypeOrmDeliveryRepository },
    provideUseCase(GetDeliveryUseCase, [DELIVERY_REPOSITORY]),
    provideUseCase(UpdateDeliveryAddressUseCase, [DELIVERY_REPOSITORY, CLOCK]),
  ],
})
export class DeliveriesModule {}

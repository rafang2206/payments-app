import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeliveryOrmEntity } from './infrastructure/persistence/delivery.orm-entity';

/** Shipping details of each purchase. */
@Module({
  imports: [TypeOrmModule.forFeature([DeliveryOrmEntity])],
})
export class DeliveriesModule {}

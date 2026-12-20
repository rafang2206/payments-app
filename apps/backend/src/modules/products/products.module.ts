import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductOrmEntity } from './infrastructure/persistence/product.orm-entity';
import { StockReservationOrmEntity } from './infrastructure/persistence/stock-reservation.orm-entity';

/** Products for sale, their stock and the reservations held on it. */
@Module({
  imports: [
    TypeOrmModule.forFeature([ProductOrmEntity, StockReservationOrmEntity]),
  ],
})
export class ProductsModule {}

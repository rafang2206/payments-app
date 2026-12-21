import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GetProductStockUseCase } from './application/get-product-stock.use-case';
import { GetProductUseCase } from './application/get-product.use-case';
import { ListProductsUseCase } from './application/list-products.use-case';
import { PRODUCT_REPOSITORY } from './domain/product.repository';
import { ProductsController } from './infrastructure/http/products.controller';
import { ProductOrmEntity } from './infrastructure/persistence/product.orm-entity';
import { StockReservationOrmEntity } from './infrastructure/persistence/stock-reservation.orm-entity';
import { TypeOrmProductRepository } from './infrastructure/persistence/typeorm-product.repository';
import { provideUseCase } from '../../shared/infrastructure/provide-use-case';

/** Products for sale, their stock and the reservations held on it. */
@Module({
  imports: [
    TypeOrmModule.forFeature([ProductOrmEntity, StockReservationOrmEntity]),
  ],
  controllers: [ProductsController],
  providers: [
    { provide: PRODUCT_REPOSITORY, useClass: TypeOrmProductRepository },
    provideUseCase(ListProductsUseCase, [PRODUCT_REPOSITORY]),
    provideUseCase(GetProductUseCase, [PRODUCT_REPOSITORY]),
    provideUseCase(GetProductStockUseCase, [PRODUCT_REPOSITORY]),
  ],
  exports: [PRODUCT_REPOSITORY],
})
export class ProductsModule {}

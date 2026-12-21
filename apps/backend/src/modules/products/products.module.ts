import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GetProductStockUseCase } from './application/get-product-stock.use-case';
import { GetProductUseCase } from './application/get-product.use-case';
import { ListProductsUseCase } from './application/list-products.use-case';
import {
  PRODUCT_REPOSITORY,
  ProductRepository,
} from './domain/product.repository';
import { ProductsController } from './infrastructure/http/products.controller';
import { ProductOrmEntity } from './infrastructure/persistence/product.orm-entity';
import { StockReservationOrmEntity } from './infrastructure/persistence/stock-reservation.orm-entity';
import { TypeOrmProductRepository } from './infrastructure/persistence/typeorm-product.repository';

/**
 * Use cases are plain classes (application/ cannot depend on Nest), so they
 * are built here from the ports they need.
 */
const useCase = <T>(UseCase: new (products: ProductRepository) => T) => ({
  provide: UseCase,
  inject: [PRODUCT_REPOSITORY],
  useFactory: (products: ProductRepository) => new UseCase(products),
});

/** Products for sale, their stock and the reservations held on it. */
@Module({
  imports: [
    TypeOrmModule.forFeature([ProductOrmEntity, StockReservationOrmEntity]),
  ],
  controllers: [ProductsController],
  providers: [
    { provide: PRODUCT_REPOSITORY, useClass: TypeOrmProductRepository },
    useCase(ListProductsUseCase),
    useCase(GetProductUseCase),
    useCase(GetProductStockUseCase),
  ],
})
export class ProductsModule {}

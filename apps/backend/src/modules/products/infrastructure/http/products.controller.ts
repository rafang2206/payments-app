import { Controller, Get, Param } from '@nestjs/common';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/domain-error.mapper';
import { uuidParam } from '../../../../shared/infrastructure/http/uuid-param.pipe';
import { GetProductStockUseCase } from '../../application/get-product-stock.use-case';
import { GetProductUseCase } from '../../application/get-product.use-case';
import { ListProductsUseCase } from '../../application/list-products.use-case';
import { ProductResponse, ProductStockResponse } from './product.response';

const productId = uuidParam('INVALID_PRODUCT_ID');

/** Read-only catalogue: there is no endpoint to create or edit products. */
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
    private readonly getProductStock: GetProductStockUseCase,
  ) {}

  @Get()
  async list(): Promise<ProductResponse[]> {
    const products = unwrapOrThrow(await this.listProducts.execute());
    return products.map((product) => ProductResponse.from(product));
  }

  @Get(':id')
  async findOne(@Param('id', productId) id: string): Promise<ProductResponse> {
    return ProductResponse.from(
      unwrapOrThrow(await this.getProduct.execute(id)),
    );
  }

  @Get(':id/stock')
  async findStock(
    @Param('id', productId) id: string,
  ): Promise<ProductStockResponse> {
    return ProductStockResponse.from(
      unwrapOrThrow(await this.getProductStock.execute(id)),
    );
  }
}

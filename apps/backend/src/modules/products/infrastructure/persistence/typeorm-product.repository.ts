import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UnexpectedError } from '../../../../shared/domain/domain-error';
import { fromPromise, Result } from '../../../../shared/domain/result';
import { Product } from '../../domain/product';
import { productStock, ProductStock } from '../../domain/product-stock';
import { ProductRepository } from '../../domain/product.repository';
import { ProductMapper } from './product.mapper';
import { ProductOrmEntity } from './product.orm-entity';

// The cause is already logged, without parameters, by RedactedTypeOrmLogger.
const storageFailure = () => new UnexpectedError();

@Injectable()
export class TypeOrmProductRepository implements ProductRepository {
  constructor(
    @InjectRepository(ProductOrmEntity)
    private readonly rows: Repository<ProductOrmEntity>,
  ) {}

  async findAll(): Promise<Result<Product[], UnexpectedError>> {
    const found = await fromPromise(
      this.rows.find({ order: { name: 'ASC' } }),
      storageFailure,
    );
    return found.map((rows) => rows.map((row) => ProductMapper.toDomain(row)));
  }

  async findById(id: string): Promise<Result<Product | null, UnexpectedError>> {
    const found = await fromPromise(
      this.rows.findOneBy({ id }),
      storageFailure,
    );
    return found.map((row) => (row ? ProductMapper.toDomain(row) : null));
  }

  async findStockById(
    id: string,
  ): Promise<Result<ProductStock | null, UnexpectedError>> {
    const found = await fromPromise(
      this.rows.findOne({
        select: { id: true, stock: true, reservedStock: true },
        where: { id },
      }),
      storageFailure,
    );
    return found.map((row) =>
      row ? productStock(row.id, row.stock, row.reservedStock) : null,
    );
  }
}

import { Product } from '../../domain/product';
import { ProductOrmEntity } from './product.orm-entity';

/** Converts between the domain entity and its database row. */
export const ProductMapper = {
  toDomain(row: ProductOrmEntity): Product {
    return Product.restore({
      id: row.id,
      name: row.name,
      description: row.description,
      priceInCents: row.priceInCents,
      stock: row.stock,
      reservedStock: row.reservedStock,
      imageUrl: row.imageUrl,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  },

  toPersistence(product: Product): ProductOrmEntity {
    const row = new ProductOrmEntity();
    row.id = product.id;
    row.name = product.name;
    row.description = product.description;
    row.priceInCents = product.priceInCents;
    row.stock = product.stock;
    row.reservedStock = product.reservedStock;
    row.imageUrl = product.imageUrl;
    row.createdAt = product.createdAt;
    row.updatedAt = product.updatedAt;
    return row;
  },
};

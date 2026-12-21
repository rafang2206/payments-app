import { CURRENCY } from '../../../../shared/domain/currency';
import { Product } from '../../domain/product';
import { ProductStock } from '../../domain/product-stock';

/** A product as the API returns it. */
export class ProductResponse {
  id: string;
  name: string;
  description: string;
  /** Unit price in cents of `currency`. */
  priceInCents: number;
  currency: string;
  stock: number;
  reservedStock: number;
  /** Units a customer can buy: `stock - reservedStock`. */
  availableStock: number;
  /** Path of the image, served by the frontend. */
  imageUrl: string;

  static from(product: Product): ProductResponse {
    return Object.assign(new ProductResponse(), {
      id: product.id,
      name: product.name,
      description: product.description,
      priceInCents: product.priceInCents,
      currency: CURRENCY,
      stock: product.stock,
      reservedStock: product.reservedStock,
      availableStock: product.availableStock,
      imageUrl: product.imageUrl,
    });
  }
}

/** The stock of a product as the API returns it. */
export class ProductStockResponse {
  productId: string;
  stock: number;
  reservedStock: number;
  availableStock: number;

  static from(stock: ProductStock): ProductStockResponse {
    return Object.assign(new ProductStockResponse(), stock);
  }
}

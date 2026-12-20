import { ValidationError } from '../../../shared/domain/domain-error';
import {
  nonEmptyText,
  nonNegativeInteger,
  positiveInteger,
} from '../../../shared/domain/guards';
import { combine, fail, ok, Result } from '../../../shared/domain/result';

export interface ProductProps {
  id: string;
  name: string;
  description: string;
  /** Unit price in cents of COP. */
  priceInCents: number;
  /** Physical units in the warehouse. */
  stock: number;
  /** Units set aside for transactions that are still in progress. */
  reservedStock: number;
  imageUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * A product for sale. Reserving units and reducing the stock are different
 * operations: a reservation only raises `reservedStock`, and only an approved
 * payment lowers `stock` (and `reservedStock` with it). What a customer can buy
 * is `availableStock`.
 *
 * Invariant: `0 <= reservedStock <= stock`.
 */
export class Product {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly priceInCents: number;
  readonly stock: number;
  readonly reservedStock: number;
  readonly imageUrl: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  private constructor(props: ProductProps) {
    this.id = props.id;
    this.name = props.name;
    this.description = props.description;
    this.priceInCents = props.priceInCents;
    this.stock = props.stock;
    this.reservedStock = props.reservedStock;
    this.imageUrl = props.imageUrl;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  /** Builds a product, checking every invariant. */
  static create(props: ProductProps): Result<Product, ValidationError> {
    return combine([
      nonEmptyText('name', props.name, 120),
      nonEmptyText('description', props.description, 1000),
      positiveInteger('priceInCents', props.priceInCents),
      nonNegativeInteger('stock', props.stock),
      nonNegativeInteger('reservedStock', props.reservedStock),
      nonEmptyText('imageUrl', props.imageUrl, 500),
    ] as const).flatMap(
      ([name, description, priceInCents, stock, reservedStock, imageUrl]) =>
        reservedStock > stock
          ? fail(
              new ValidationError(
                'INVALID_RESERVED_STOCK',
                'reservedStock cannot exceed stock',
              ),
            )
          : ok(
              new Product({
                ...props,
                name,
                description,
                priceInCents,
                stock,
                reservedStock,
                imageUrl,
              }),
            ),
    );
  }

  /**
   * Rebuilds a product that was already valid when it was stored. Only
   * persistence mappers use it; the database enforces the same invariants.
   */
  static restore(props: ProductProps): Product {
    return new Product(props);
  }

  /** Units a customer can still buy. */
  get availableStock(): number {
    return this.stock - this.reservedStock;
  }
}

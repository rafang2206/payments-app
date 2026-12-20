import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { bigintTransformer } from '../../../../shared/infrastructure/database/bigint.transformer';

@Entity('products')
@Check('products_price_positive', '"price_in_cents" > 0')
// Reserving never lowers the stock, so the reserved units must fit inside it.
// This also keeps the stock from going negative.
@Check(
  'products_reserved_stock_within_stock',
  '"reserved_stock" >= 0 AND "reserved_stock" <= "stock"',
)
export class ProductOrmEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 1000 })
  description: string;

  @Column({ type: 'bigint', transformer: bigintTransformer })
  priceInCents: number;

  @Column({ type: 'integer' })
  stock: number;

  @Column({ type: 'integer', default: 0 })
  reservedStock: number;

  @Column({ type: 'varchar', length: 500 })
  imageUrl: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

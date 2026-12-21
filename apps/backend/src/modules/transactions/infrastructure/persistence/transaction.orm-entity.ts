import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { bigintTransformer } from '../../../../shared/infrastructure/database/bigint.transformer';
import { CustomerOrmEntity } from '../../../customers/infrastructure/persistence/customer.orm-entity';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity';
import { TransactionStatus } from '../../domain/transaction';

/**
 * A purchase. There is deliberately no column for card data or the card
 * token: they never reach the database.
 */
@Entity('transactions')
@Unique('transactions_reference_unique', ['reference'])
@Unique('transactions_external_id_unique', ['externalId'])
@Check('transactions_quantity_positive', '"quantity" > 0')
@Check(
  'transactions_amounts_non_negative',
  '"product_amount_in_cents" > 0 AND "base_fee_in_cents" >= 0 AND "delivery_fee_in_cents" >= 0',
)
@Check(
  'transactions_total_is_sum',
  '"total_in_cents" = "product_amount_in_cents" + "base_fee_in_cents" + "delivery_fee_in_cents"',
)
export class TransactionOrmEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 64 })
  reference: string;

  @Column({
    type: 'enum',
    enum: Object.values(TransactionStatus),
    enumName: 'transaction_status',
    default: TransactionStatus.Pending,
  })
  status: TransactionStatus;

  @Column({ type: 'integer' })
  quantity: number;

  @Column({ type: 'bigint', transformer: bigintTransformer })
  productAmountInCents: number;

  @Column({ type: 'bigint', transformer: bigintTransformer })
  baseFeeInCents: number;

  @Column({ type: 'bigint', transformer: bigintTransformer })
  deliveryFeeInCents: number;

  @Column({ type: 'bigint', transformer: bigintTransformer })
  totalInCents: number;

  /** The gateway's transaction id; `null` until the payment is sent. */
  @Column({ type: 'varchar', length: 64, nullable: true })
  externalId: string | null;

  /** When the payment was claimed to be sent; `null` before that. */
  @Column({ type: 'timestamptz', nullable: true })
  paymentRequestedAt: Date | null;

  /** The gateway's explanation of the final status. */
  @Column({ type: 'varchar', length: 255, nullable: true })
  statusMessage: string | null;

  @Index('transactions_customer_id_index')
  @Column('uuid')
  customerId: string;

  @ManyToOne(() => CustomerOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'customer_id',
    foreignKeyConstraintName: 'transactions_customer_id_fkey',
  })
  customer?: CustomerOrmEntity;

  @Index('transactions_product_id_index')
  @Column('uuid')
  productId: string;

  @ManyToOne(() => ProductOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'transactions_product_id_fkey',
  })
  product?: ProductOrmEntity;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

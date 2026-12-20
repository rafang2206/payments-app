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
import { TransactionOrmEntity } from '../../../transactions/infrastructure/persistence/transaction.orm-entity';
import { StockReservationStatus } from '../../domain/stock-reservation';
import { ProductOrmEntity } from './product.orm-entity';

@Entity('stock_reservations')
// One reservation per transaction, so a retried request cannot reserve twice.
@Unique('stock_reservations_transaction_id_unique', ['transactionId'])
@Check('stock_reservations_quantity_positive', '"quantity" > 0')
// The scheduled release looks up active reservations past their deadline.
@Index('stock_reservations_status_expires_at_index', ['status', 'expiresAt'])
export class StockReservationOrmEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Index('stock_reservations_product_id_index')
  @Column('uuid')
  productId: string;

  @ManyToOne(() => ProductOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'stock_reservations_product_id_fkey',
  })
  product?: ProductOrmEntity;

  @Column('uuid')
  transactionId: string;

  // One per transaction: the named unique constraint above enforces it.
  @ManyToOne(() => TransactionOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'transaction_id',
    foreignKeyConstraintName: 'stock_reservations_transaction_id_fkey',
  })
  transaction?: TransactionOrmEntity;

  @Column({ type: 'integer' })
  quantity: number;

  @Column({
    type: 'enum',
    enum: Object.values(StockReservationStatus),
    enumName: 'stock_reservation_status',
    default: StockReservationStatus.Active,
  })
  status: StockReservationStatus;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

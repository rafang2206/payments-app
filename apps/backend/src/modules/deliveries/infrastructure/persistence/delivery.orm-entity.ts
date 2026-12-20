import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { TransactionOrmEntity } from '../../../transactions/infrastructure/persistence/transaction.orm-entity';
import { DeliveryStatus } from '../../domain/delivery';

@Entity('deliveries')
@Unique('deliveries_transaction_id_unique', ['transactionId'])
export class DeliveryOrmEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column('uuid')
  transactionId: string;

  // One per transaction: the named unique constraint above enforces it.
  @ManyToOne(() => TransactionOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'transaction_id',
    foreignKeyConstraintName: 'deliveries_transaction_id_fkey',
  })
  transaction?: TransactionOrmEntity;

  @Column({ type: 'varchar', length: 200 })
  address: string;

  @Column({ type: 'varchar', length: 80 })
  city: string;

  @Column({ type: 'varchar', length: 80 })
  region: string;

  @Column({ type: 'varchar', length: 12, nullable: true })
  postalCode: string | null;

  @Column({
    type: 'enum',
    enum: Object.values(DeliveryStatus),
    enumName: 'delivery_status',
    default: DeliveryStatus.Pending,
  })
  status: DeliveryStatus;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

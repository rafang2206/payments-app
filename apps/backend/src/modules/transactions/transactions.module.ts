import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionOrmEntity } from './infrastructure/persistence/transaction.orm-entity';

/** Purchases and their payment status. */
@Module({
  imports: [TypeOrmModule.forFeature([TransactionOrmEntity])],
})
export class TransactionsModule {}

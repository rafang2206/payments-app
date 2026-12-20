import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomerOrmEntity } from './infrastructure/persistence/customer.orm-entity';

/** The people who buy. */
@Module({
  imports: [TypeOrmModule.forFeature([CustomerOrmEntity])],
})
export class CustomersModule {}

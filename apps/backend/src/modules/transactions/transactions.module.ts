import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CLOCK } from '../../shared/domain/clock';
import { ID_GENERATOR } from '../../shared/domain/id-generator';
import { AppConfig } from '../../shared/infrastructure/config/app-config.service';
import { provideUseCase } from '../../shared/infrastructure/provide-use-case';
import { CustomersModule } from '../customers/customers.module';
import { CUSTOMER_REPOSITORY } from '../customers/domain/customer.repository';
import { PRODUCT_REPOSITORY } from '../products/domain/product.repository';
import { ProductsModule } from '../products/products.module';
import { CreateTransactionUseCase } from './application/create-transaction.use-case';
import { CHECKOUT_SETTINGS, CheckoutSettings } from './domain/checkout';
import { TRANSACTION_REPOSITORY } from './domain/transaction.repository';
import { TransactionsController } from './infrastructure/http/transactions.controller';
import { TransactionOrmEntity } from './infrastructure/persistence/transaction.orm-entity';
import { TypeOrmTransactionRepository } from './infrastructure/persistence/typeorm-transaction.repository';

/** Purchases and their payment status. */
@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionOrmEntity]),
    ProductsModule,
    CustomersModule,
  ],
  controllers: [TransactionsController],
  providers: [
    { provide: TRANSACTION_REPOSITORY, useClass: TypeOrmTransactionRepository },
    {
      provide: CHECKOUT_SETTINGS,
      inject: [AppConfig],
      useFactory: (config: AppConfig): CheckoutSettings => ({
        fees: config.fees,
        reservationTtlMinutes: config.reservationTtlMinutes,
      }),
    },
    provideUseCase(CreateTransactionUseCase, [
      PRODUCT_REPOSITORY,
      CUSTOMER_REPOSITORY,
      TRANSACTION_REPOSITORY,
      ID_GENERATOR,
      CLOCK,
      CHECKOUT_SETTINGS,
    ]),
  ],
})
export class TransactionsModule {}

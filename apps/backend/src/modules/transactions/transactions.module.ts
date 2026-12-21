import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CLOCK } from '../../shared/domain/clock';
import { DELAY } from '../../shared/domain/delay';
import { ID_GENERATOR } from '../../shared/domain/id-generator';
import { AppConfig } from '../../shared/infrastructure/config/app-config.service';
import { provideUseCase } from '../../shared/infrastructure/provide-use-case';
import { CustomersModule } from '../customers/customers.module';
import { CUSTOMER_REPOSITORY } from '../customers/domain/customer.repository';
import { PAYMENT_GATEWAY } from '../payment-gateway/domain/payment-gateway.port';
import { PaymentGatewayModule } from '../payment-gateway/payment-gateway.module';
import { PRODUCT_REPOSITORY } from '../products/domain/product.repository';
import { ProductsModule } from '../products/products.module';
import { CreateTransactionUseCase } from './application/create-transaction.use-case';
import { ExpireReservationsUseCase } from './application/expire-reservations.use-case';
import { GetTransactionUseCase } from './application/get-transaction.use-case';
import { HandlePaymentEventUseCase } from './application/handle-payment-event.use-case';
import { FinalizeTransactionUseCase } from './application/finalize-transaction.use-case';
import { PayTransactionUseCase } from './application/pay-transaction.use-case';
import { QuotePurchaseUseCase } from './application/quote-purchase.use-case';
import { CHECKOUT_SETTINGS, CheckoutSettings } from './domain/checkout';
import { PAYMENT_POLLING, PaymentPolling } from './domain/payment';
import { TRANSACTION_REPOSITORY } from './domain/transaction.repository';
import { PaymentEventsController } from './infrastructure/http/payment-events.controller';
import { PurchaseQuotesController } from './infrastructure/http/purchase-quotes.controller';
import { TransactionsController } from './infrastructure/http/transactions.controller';
import { ReservationExpiryJob } from './infrastructure/jobs/reservation-expiry.job';
import { TransactionOrmEntity } from './infrastructure/persistence/transaction.orm-entity';
import { TypeOrmTransactionRepository } from './infrastructure/persistence/typeorm-transaction.repository';

/** Purchases and their payment status. */
@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionOrmEntity]),
    ProductsModule,
    CustomersModule,
    PaymentGatewayModule,
  ],
  controllers: [
    PurchaseQuotesController,
    TransactionsController,
    PaymentEventsController,
  ],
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
    {
      // Up to ~7.5 s waiting for the gateway, plus the time of each read.
      provide: PAYMENT_POLLING,
      useValue: { attempts: 5, intervalMs: 1500 } satisfies PaymentPolling,
    },
    provideUseCase(QuotePurchaseUseCase, [
      PRODUCT_REPOSITORY,
      CHECKOUT_SETTINGS,
    ]),
    provideUseCase(FinalizeTransactionUseCase, [TRANSACTION_REPOSITORY]),
    provideUseCase(ExpireReservationsUseCase, [TRANSACTION_REPOSITORY, CLOCK]),
    provideUseCase(GetTransactionUseCase, [
      TRANSACTION_REPOSITORY,
      PAYMENT_GATEWAY,
      CLOCK,
      FinalizeTransactionUseCase,
      ExpireReservationsUseCase,
    ]),
    provideUseCase(HandlePaymentEventUseCase, [
      TRANSACTION_REPOSITORY,
      FinalizeTransactionUseCase,
    ]),
    ReservationExpiryJob,
    provideUseCase(PayTransactionUseCase, [
      TRANSACTION_REPOSITORY,
      CUSTOMER_REPOSITORY,
      PAYMENT_GATEWAY,
      CLOCK,
      DELAY,
      PAYMENT_POLLING,
      FinalizeTransactionUseCase,
    ]),
  ],
})
export class TransactionsModule {}

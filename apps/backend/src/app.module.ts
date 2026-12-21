import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CustomersModule } from './modules/customers/customers.module';
import { DeliveriesModule } from './modules/deliveries/deliveries.module';
import { PaymentGatewayModule } from './modules/payment-gateway/payment-gateway.module';
import { ProductsModule } from './modules/products/products.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { AppConfigModule } from './shared/infrastructure/config/config.module';
import { DatabaseModule } from './shared/infrastructure/database/database.module';
import { requestValidationPipe } from './shared/infrastructure/http/request-validation.pipe';
import { RuntimeModule } from './shared/infrastructure/runtime/runtime.module';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    RuntimeModule,
    // Runs the release of expired reservations (ReservationExpiryJob).
    ScheduleModule.forRoot(),
    ProductsModule,
    CustomersModule,
    TransactionsModule,
    DeliveriesModule,
    PaymentGatewayModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Bound here rather than in main.ts so that e2e tests validate too.
    { provide: APP_PIPE, useFactory: requestValidationPipe },
  ],
})
export class AppModule {}

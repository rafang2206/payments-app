import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CustomersModule } from './modules/customers/customers.module';
import { DeliveriesModule } from './modules/deliveries/deliveries.module';
import { PaymentGatewayModule } from './modules/payment-gateway/payment-gateway.module';
import { ProductsModule } from './modules/products/products.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { AppConfig } from './shared/infrastructure/config/app-config.service';
import { AppConfigModule } from './shared/infrastructure/config/config.module';
import { DatabaseModule } from './shared/infrastructure/database/database.module';
import { HealthModule } from './shared/infrastructure/health/health.module';
import { HttpExceptionFilter } from './shared/infrastructure/http/http-exception.filter';
import { requestValidationPipe } from './shared/infrastructure/http/request-validation.pipe';
import { RuntimeModule } from './shared/infrastructure/runtime/runtime.module';

/** Requests per minute and client IP, unless a route sets its own limit. */
export const DEFAULT_RATE_LIMIT = 100;

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    RuntimeModule,
    // Runs the release of expired reservations (ReservationExpiryJob).
    ScheduleModule.forRoot(),
    ThrottlerModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        throttlers: [{ ttl: 60_000, limit: DEFAULT_RATE_LIMIT }],
        skipIf: () => !config.rateLimitEnabled,
        errorMessage: 'Too many requests, try again later',
      }),
    }),
    HealthModule,
    ProductsModule,
    CustomersModule,
    TransactionsModule,
    DeliveriesModule,
    PaymentGatewayModule,
  ],
  providers: [
    // Bound here rather than in main.ts so that e2e tests run them too.
    { provide: APP_PIPE, useFactory: requestValidationPipe },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}

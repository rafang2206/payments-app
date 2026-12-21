import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CLOCK } from '../../shared/domain/clock';
import { ID_GENERATOR } from '../../shared/domain/id-generator';
import { provideUseCase } from '../../shared/infrastructure/provide-use-case';
import { GetCustomerUseCase } from './application/get-customer.use-case';
import { RegisterCustomerUseCase } from './application/register-customer.use-case';
import { CUSTOMER_REPOSITORY } from './domain/customer.repository';
import { CustomersController } from './infrastructure/http/customers.controller';
import { CustomerOrmEntity } from './infrastructure/persistence/customer.orm-entity';
import { TypeOrmCustomerRepository } from './infrastructure/persistence/typeorm-customer.repository';

/** The people who buy. */
@Module({
  imports: [TypeOrmModule.forFeature([CustomerOrmEntity])],
  controllers: [CustomersController],
  providers: [
    { provide: CUSTOMER_REPOSITORY, useClass: TypeOrmCustomerRepository },
    provideUseCase(RegisterCustomerUseCase, [
      CUSTOMER_REPOSITORY,
      ID_GENERATOR,
      CLOCK,
    ]),
    provideUseCase(GetCustomerUseCase, [CUSTOMER_REPOSITORY]),
  ],
  exports: [CUSTOMER_REPOSITORY],
})
export class CustomersModule {}

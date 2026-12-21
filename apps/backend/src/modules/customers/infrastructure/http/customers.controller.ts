import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/domain-error.mapper';
import { uuidParam } from '../../../../shared/infrastructure/http/uuid-param.pipe';
import { GetCustomerUseCase } from '../../application/get-customer.use-case';
import { RegisterCustomerUseCase } from '../../application/register-customer.use-case';
import { CustomerResponse } from './customer.response';
import {
  type RegisterCustomerBody,
  registerCustomerSchema,
} from './customer.schemas';

/** The part of the HTTP response the controller touches. */
interface StatusResponse {
  status(code: number): unknown;
}

@Controller('customers')
export class CustomersController {
  constructor(
    private readonly registerCustomer: RegisterCustomerUseCase,
    private readonly getCustomer: GetCustomerUseCase,
  ) {}

  /** 201 when the customer is new, 200 when the email already existed. */
  @Post()
  async register(
    @Body({ schema: registerCustomerSchema }) body: RegisterCustomerBody,
    @Res({ passthrough: true }) response: StatusResponse,
  ): Promise<CustomerResponse> {
    const { customer, created } = unwrapOrThrow(
      await this.registerCustomer.execute(body),
    );
    response.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return CustomerResponse.from(customer);
  }

  @Get(':id')
  async findOne(
    @Param('id', uuidParam('INVALID_CUSTOMER_ID')) id: string,
  ): Promise<CustomerResponse> {
    return CustomerResponse.from(
      unwrapOrThrow(await this.getCustomer.execute(id)),
    );
  }
}

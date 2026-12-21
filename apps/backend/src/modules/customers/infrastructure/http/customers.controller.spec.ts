import { HttpStatus } from '@nestjs/common';
import { customerProps, IDS } from '../../../../../test/fixtures/entities';
import { NotFoundError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { GetCustomerUseCase } from '../../application/get-customer.use-case';
import { RegisterCustomerUseCase } from '../../application/register-customer.use-case';
import { Customer } from '../../domain/customer';
import { CustomersController } from './customers.controller';

const customer = Customer.restore(customerProps());
const body = {
  fullName: customer.fullName,
  email: customer.email,
  phone: customer.phone,
};
const expectedResponse = {
  id: IDS.customer,
  fullName: customer.fullName,
  email: customer.email,
  phone: customer.phone,
  createdAt: customer.createdAt.toISOString(),
  updatedAt: customer.updatedAt.toISOString(),
};

const setup = () => {
  const registerCustomer = { execute: jest.fn() };
  const getCustomer = { execute: jest.fn() };
  const response = { status: jest.fn() };
  const controller = new CustomersController(
    registerCustomer as unknown as RegisterCustomerUseCase,
    getCustomer as unknown as GetCustomerUseCase,
  );
  return { controller, registerCustomer, getCustomer, response };
};

describe('CustomersController', () => {
  it.each([
    [true, HttpStatus.CREATED],
    [false, HttpStatus.OK],
  ])(
    'answers a registration with created: %p with status %i',
    async (created, status) => {
      const { controller, registerCustomer, response } = setup();
      registerCustomer.execute.mockResolvedValue(ok({ customer, created }));

      await expect(controller.register(body, response)).resolves.toEqual(
        expectedResponse,
      );
      expect(registerCustomer.execute).toHaveBeenCalledWith(body);
      expect(response.status).toHaveBeenCalledWith(status);
    },
  );

  it('returns one customer', async () => {
    const { controller, getCustomer } = setup();
    getCustomer.execute.mockResolvedValue(ok(customer));

    await expect(controller.findOne(IDS.customer)).resolves.toEqual(
      expectedResponse,
    );
  });

  it('answers 404 for a customer that does not exist', async () => {
    const { controller, getCustomer } = setup();
    getCustomer.execute.mockResolvedValue(
      fail(new NotFoundError('CUSTOMER_NOT_FOUND', 'Not found')),
    );

    await expect(controller.findOne(IDS.customer)).rejects.toMatchObject({
      status: HttpStatus.NOT_FOUND,
    });
  });
});

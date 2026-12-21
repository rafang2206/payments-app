import { HttpStatus, Logger } from '@nestjs/common';
import { ValidationError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { PaymentEventVerifier } from '../../../payment-gateway/domain/payment-event';
import { HandlePaymentEventUseCase } from '../../application/handle-payment-event.use-case';
import { PaymentEventsController } from './payment-events.controller';

describe('PaymentEventsController', () => {
  let log: jest.SpyInstance;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  const setup = () => {
    const verifier = { verify: jest.fn() };
    const handle = { execute: jest.fn().mockResolvedValue(ok('applied')) };
    const controller = new PaymentEventsController(
      verifier as unknown as PaymentEventVerifier,
      handle as unknown as HandlePaymentEventUseCase,
    );
    return { controller, verifier, handle };
  };

  it('verifies the event with the header checksum, applies it and acknowledges it', async () => {
    const { controller, verifier, handle } = setup();
    const event = { type: 'transaction.updated', transaction: {} };
    verifier.verify.mockReturnValue(ok(event));

    await expect(controller.receive({ any: 1 }, 'abc')).resolves.toEqual({
      received: true,
    });
    expect(verifier.verify).toHaveBeenCalledWith({ any: 1 }, 'abc');
    expect(handle.execute).toHaveBeenCalledWith(event);
    expect(log).toHaveBeenCalledWith(
      'Payment event transaction.updated: applied',
    );
  });

  it('logs the name of an ignored event', async () => {
    const { controller, verifier, handle } = setup();
    verifier.verify.mockReturnValue(ok({ type: 'ignored', name: 'other' }));
    handle.execute.mockResolvedValue(ok('ignored'));

    await controller.receive({}, undefined);

    expect(log).toHaveBeenCalledWith('Payment event other: ignored');
  });

  it('answers 400 and does nothing for an event that fails verification', async () => {
    const { controller, verifier, handle } = setup();
    verifier.verify.mockReturnValue(
      fail(new ValidationError('INVALID_EVENT_SIGNATURE', 'Bad checksum')),
    );

    await expect(controller.receive({}, undefined)).rejects.toMatchObject({
      status: HttpStatus.BAD_REQUEST,
    });
    expect(handle.execute).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      'Rejected payment event: INVALID_EVENT_SIGNATURE',
    );
  });
});

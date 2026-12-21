import { Logger } from '@nestjs/common';
import { UnexpectedError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { ExpireReservationsUseCase } from '../../application/expire-reservations.use-case';
import { ReservationExpiryJob } from './reservation-expiry.job';

describe('ReservationExpiryJob', () => {
  let log: jest.SpyInstance;
  let error: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  const setup = (execute: jest.Mock) =>
    new ReservationExpiryJob({
      execute,
    } as unknown as ExpireReservationsUseCase);

  it('logs how many reservations it released, and nothing when none', async () => {
    const execute = jest
      .fn()
      .mockResolvedValueOnce(ok(3))
      .mockResolvedValueOnce(ok(0));
    const job = setup(execute);

    await job.run();
    await job.run();

    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith('Released 3 expired reservation(s)');
  });

  it('logs only the error code of a failure', async () => {
    await setup(jest.fn().mockResolvedValue(fail(new UnexpectedError()))).run();

    expect(error).toHaveBeenCalledWith(
      'Releasing expired reservations failed: UNEXPECTED_ERROR',
    );
  });

  it('never runs twice at the same time, and runs again after a crash', async () => {
    let finish: (value: unknown) => void = () => undefined;
    const execute = jest
      .fn()
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue(ok(0));
    const job = setup(execute);

    const first = job.run();
    await job.run();
    expect(execute).toHaveBeenCalledTimes(1);
    finish(ok(0));
    await first;

    await expect(job.run()).rejects.toThrow('boom');
    await job.run();
    expect(execute).toHaveBeenCalledTimes(3);
  });
});

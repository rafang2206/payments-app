import { HealthCheckService, TypeOrmHealthIndicator } from '@nestjs/terminus';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const setup = () => {
    const health = { check: jest.fn().mockResolvedValue({ status: 'ok' }) };
    const database = {
      pingCheck: jest.fn().mockResolvedValue({ database: { status: 'up' } }),
    };
    const controller = new HealthController(
      health as unknown as HealthCheckService,
      database as unknown as TypeOrmHealthIndicator,
    );
    return { controller, health, database };
  };

  it('answers liveness without touching the database', () => {
    const { controller, health } = setup();

    expect(controller.live()).toEqual({ status: 'ok' });
    expect(health.check).not.toHaveBeenCalled();
  });

  it('checks readiness with a database ping', async () => {
    const { controller, health, database } = setup();

    await expect(controller.ready()).resolves.toEqual({ status: 'ok' });
    const [checks] = health.check.mock.calls[0] as [(() => Promise<unknown>)[]];
    await checks[0]();
    expect(database.pingCheck).toHaveBeenCalledWith('database', {
      timeout: 1000,
    });
  });
});

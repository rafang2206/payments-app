import { Logger } from '@nestjs/common';
import { RedactedTypeOrmLogger } from './redacted-typeorm.logger';

describe('RedactedTypeOrmLogger', () => {
  const logger = new RedactedTypeOrmLogger();
  let error: jest.SpyInstance;
  let warn: jest.SpyInstance;
  let log: jest.SpyInstance;

  beforeEach(() => {
    error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('logs a failed query without its parameters', () => {
    const query = 'INSERT INTO "customers"("email") VALUES ($1)';

    logger.logQueryError(new Error('duplicate key'), query);

    expect(error).toHaveBeenCalledWith(
      `Query failed: duplicate key -- ${query}`,
    );
    expect(JSON.stringify(error.mock.calls)).not.toContain('@');
  });

  it('accepts an error given as text', () => {
    logger.logQueryError('timeout', 'SELECT 1');

    expect(error).toHaveBeenCalledWith('Query failed: timeout -- SELECT 1');
  });

  it('warns about slow queries without their parameters', () => {
    logger.logQuerySlow(1500, 'SELECT * FROM "products" WHERE "id" = $1');

    expect(warn).toHaveBeenCalledWith(
      'Slow query (1500 ms): SELECT * FROM "products" WHERE "id" = $1',
    );
  });

  it('logs migrations, the messages of the migration commands and warnings', () => {
    logger.logMigration('Migration InitialSchema has been executed');
    logger.logSchemaBuild('No migrations are pending');
    logger.log('warn', 'pool is full');

    expect(log).toHaveBeenCalledWith(
      'Migration InitialSchema has been executed',
    );
    expect(log).toHaveBeenCalledWith('No migrations are pending');
    expect(warn).toHaveBeenCalledWith('pool is full');
  });

  it('stays silent for successful queries and info logs', () => {
    logger.logQuery();
    logger.log('info', 'connected');
    logger.log('log', 'something');

    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });
});

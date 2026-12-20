import { AppConfig } from '../config/app-config.service';
import { RedactedTypeOrmLogger } from './redacted-typeorm.logger';
import { SnakeNamingStrategy } from './snake-naming.strategy';
import {
  buildDataSourceOptions,
  buildTypeOrmModuleOptions,
  ENTITIES_GLOB,
  MIGRATIONS_GLOB,
} from './typeorm-options';

const DATABASE_URL = 'postgresql://user:pass@localhost:5432/payments_test';

const configFor = (isProduction: boolean) =>
  ({ databaseUrl: DATABASE_URL, isProduction }) as AppConfig;

describe('buildDataSourceOptions', () => {
  const options = buildDataSourceOptions(DATABASE_URL);

  it('connects to PostgreSQL with the given URL', () => {
    expect(options).toMatchObject({ type: 'postgres', url: DATABASE_URL });
  });

  it('only changes the schema through explicit migrations', () => {
    expect(options).toMatchObject({
      synchronize: false,
      migrationsRun: false,
      migrationsTableName: 'migrations',
      migrations: [MIGRATIONS_GLOB],
    });
  });

  it('names columns in snake_case', () => {
    expect(options.namingStrategy).toBeInstanceOf(SnakeNamingStrategy);
  });

  it('logs failures and slow queries without their parameters', () => {
    expect(options.logger).toBeInstanceOf(RedactedTypeOrmLogger);
    expect(options.logging).toEqual(['error', 'warn', 'migration']);
    expect(options.maxQueryExecutionTime).toBe(1000);
  });

  it('finds entities and migrations with the extension of the running code', () => {
    expect(options.entities).toEqual([ENTITIES_GLOB]);
    expect(ENTITIES_GLOB).toMatch(
      /modules\/\*\*\/infrastructure\/persistence\/\*\.orm-entity\.ts$/,
    );
    expect(MIGRATIONS_GLOB).toMatch(/database\/migrations\/\*\.ts$/);
  });
});

describe('buildTypeOrmModuleOptions', () => {
  it('loads the entities registered by each context instead of the glob', () => {
    expect(buildTypeOrmModuleOptions(configFor(false))).toMatchObject({
      url: DATABASE_URL,
      synchronize: false,
      entities: [],
      autoLoadEntities: true,
    });
  });

  it('fails fast outside production', () => {
    expect(buildTypeOrmModuleOptions(configFor(false))).toMatchObject({
      retryAttempts: 2,
    });
  });

  it('waits longer for the database in production', () => {
    expect(buildTypeOrmModuleOptions(configFor(true))).toMatchObject({
      retryAttempts: 10,
    });
  });
});

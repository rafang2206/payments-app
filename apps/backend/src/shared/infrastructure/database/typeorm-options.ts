import { extname, join } from 'node:path';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import type { DataSourceOptions } from 'typeorm';
import type { AppConfig } from '../config/app-config.service';
import { RedactedTypeOrmLogger } from './redacted-typeorm.logger';
import { SnakeNamingStrategy } from './snake-naming.strategy';

// `.ts` when running from source (Jest, the TypeORM CLI through ts-node) and
// `.js` when running from `dist/`. Matching on it keeps the globs from also
// picking up the `.d.ts` files that the build emits next to the `.js` ones.
const extension = extname(__filename);

/** ORM entities live in each context's persistence adapter. */
export const ENTITIES_GLOB = join(
  __dirname,
  '..',
  '..',
  '..',
  'modules',
  '**',
  'infrastructure',
  'persistence',
  `*.orm-entity${extension}`,
);

/** Versioned migrations, shared by every context, applied in order. */
export const MIGRATIONS_GLOB = join(__dirname, 'migrations', `*${extension}`);

/**
 * Connection options shared by the Nest app and the TypeORM CLI.
 *
 * The schema only changes through migrations: `synchronize` is off everywhere,
 * and migrations are applied as an explicit step (`pnpm migration:run`), never
 * when the app boots. Queries and their parameters are never logged, so that
 * customer data does not reach the logs; failures and queries slower than one
 * second are logged without parameters.
 */
export function buildDataSourceOptions(databaseUrl: string): DataSourceOptions {
  return {
    type: 'postgres',
    url: databaseUrl,
    entities: [ENTITIES_GLOB],
    migrations: [MIGRATIONS_GLOB],
    migrationsTableName: 'migrations',
    namingStrategy: new SnakeNamingStrategy(),
    synchronize: false,
    migrationsRun: false,
    logger: new RedactedTypeOrmLogger(),
    logging: ['error', 'warn', 'migration'],
    maxQueryExecutionTime: 1000,
  };
}

/**
 * Options for `TypeOrmModule.forRootAsync`. Inside the app, each context
 * registers its entities with `TypeOrmModule.forFeature`, so they are loaded
 * from there instead of from the glob.
 */
export function buildTypeOrmModuleOptions(
  config: AppConfig,
): TypeOrmModuleOptions {
  return {
    ...buildDataSourceOptions(config.databaseUrl),
    entities: [],
    autoLoadEntities: true,
    // Fail fast in development and tests; give a managed database more time
    // to accept connections when the app starts in production.
    retryAttempts: config.isProduction ? 10 : 2,
    retryDelay: 3000,
  };
}

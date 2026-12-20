import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../src/shared/infrastructure/database/typeorm-options';
import { validEnv } from './fixtures/env';

/**
 * Brings the e2e database (`payments_test`, see `docker-compose.yml`) up to
 * date before any test runs, so that the tests always see the current schema.
 */
export default async function globalSetup(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL ?? validEnv.DATABASE_URL;
  const dataSource = new DataSource(buildDataSourceOptions(databaseUrl));

  try {
    await dataSource.initialize();
  } catch (cause) {
    throw new Error(
      `Cannot connect to the e2e database. Start it with \`docker compose up -d\` from the repository root.`,
      { cause },
    );
  }

  try {
    await dataSource.runMigrations({ transaction: 'each' });
  } finally {
    await dataSource.destroy();
  }
}

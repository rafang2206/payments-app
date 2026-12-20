import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { envSchema } from '../config/env.schema';
import { buildDataSourceOptions } from './typeorm-options';

/**
 * Entry point for the TypeORM CLI (`pnpm migration:*`), which runs outside
 * Nest and so cannot inject `AppConfig`. It loads `.env` from the working
 * directory when there is one (in CI and production the variables come from
 * the environment) and validates only what it needs.
 */
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const { DATABASE_URL } = envSchema
  .pick({ DATABASE_URL: true })
  .parse(process.env);

export default new DataSource(buildDataSourceOptions(DATABASE_URL));

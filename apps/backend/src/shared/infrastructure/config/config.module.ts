import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppConfig } from './app-config.service';
import { envSchema } from './env.schema';

/**
 * Loads `.env` (if present) and validates `process.env` at startup: a missing
 * or invalid variable stops the app before it accepts any request.
 */
@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      validationSchema: envSchema,
    }),
  ],
  providers: [AppConfig],
  exports: [AppConfig],
})
export class AppConfigModule {}

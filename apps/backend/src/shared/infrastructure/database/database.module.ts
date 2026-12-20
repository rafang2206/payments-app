import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfig } from '../config/app-config.service';
import { buildTypeOrmModuleOptions } from './typeorm-options';

/** Opens the PostgreSQL connection pool that every context shares. */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [AppConfig],
      useFactory: buildTypeOrmModuleOptions,
    }),
  ],
})
export class DatabaseModule {}

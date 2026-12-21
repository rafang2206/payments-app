import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { AppConfig } from './shared/infrastructure/config/app-config.service';
import { configureApp } from './shared/infrastructure/http/configure-app';

async function bootstrap() {
  const production = process.env.NODE_ENV === 'production';
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // JSON lines in production, for the platform's log collector.
    logger: new ConsoleLogger({
      json: production,
      logLevels: production
        ? ['log', 'warn', 'error', 'fatal']
        : ['log', 'warn', 'error', 'fatal', 'debug'],
    }),
  });
  const config = app.get(AppConfig);
  configureApp(app, config);
  app.enableShutdownHooks();

  // Longer than the load balancer's idle timeout (AWS ALB: 60 s), so it never
  // reuses a connection Node already closed.
  const server = app.getHttpServer();
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  await app.listen(config.port, '0.0.0.0');
}
void bootstrap();

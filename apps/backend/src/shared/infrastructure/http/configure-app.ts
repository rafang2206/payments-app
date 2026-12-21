import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppConfig } from '../config/app-config.service';

/** Largest JSON body accepted; checkout bodies are a few hundred bytes. */
export const BODY_LIMIT = '10kb';

/** Where Swagger UI is served; the JSON document is at `/docs-json`. */
export const DOCS_PATH = 'docs';

/**
 * HTTP hardening and OpenAPI, shared by `main.ts` and the e2e tests so that
 * both run the same setup.
 */
export function configureApp(
  app: NestExpressApplication,
  config: AppConfig,
): void {
  if (config.trustProxyHops > 0) {
    app.set('trust proxy', config.trustProxyHops);
  }
  app.disable('x-powered-by');
  app.use(helmet());
  app.enableCors({
    origin: config.corsOrigins,
    methods: ['GET', 'POST', 'PATCH'],
    allowedHeaders: ['Content-Type'],
    maxAge: 600,
  });
  app.useBodyParser('json', { limit: BODY_LIMIT });
  app.useBodyParser('urlencoded', { limit: BODY_LIMIT, extended: false });

  const document = new DocumentBuilder()
    .setTitle('Payments API')
    .setDescription(
      'Checkout of one product paid by card through a payment gateway (sandbox). ' +
        'Amounts are in cents of COP. Errors answer `{ statusCode, code, message }`.',
    )
    .setVersion('1.0')
    .build();
  SwaggerModule.setup(DOCS_PATH, app, () =>
    SwaggerModule.createDocument(app, document),
  );
}

# AGENTS.md — backend

API REST en NestJS. Las reglas globales del proyecto están en el `AGENTS.md` de la raíz; este archivo añade las del backend.

## NestJS

La versión de NestJS de esta app (12) probablemente es más nueva que la que conoces. https://docs.nestjs.com/llms.txt indexa su documentación, con una página en markdown por capítulo: busca ahí antes de fiarte de la memoria. Las skills oficiales de Nest están en `.claude/skills/` y se actualizan con `npx @nestjs/skills@latest add --agent claude` (solo para Claude Code, para no volver a crear `.agents/`). Varias skills describen proyectos ESM con Vitest; este proyecto es CommonJS con Jest, y en lo que difieran manda lo que dice este archivo.

Antes de añadir una librería o escribir algo propio, revisa si Nest tiene un paquete oficial. Los que aplican a este proyecto:

- Configuración: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md).
- Base de datos: [`@nestjs/typeorm`](https://docs.nestjs.com/data/typeorm.md) con TypeORM 1.x y PostgreSQL. Consulta también la documentación de TypeORM 1.x (https://typeorm.io), que cambia respecto a la 0.3.
- OpenAPI: [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md).
- Rate limiting: [`@nestjs/throttler`](https://docs.nestjs.com/security/rate-limiting.md). Health checks: [`@nestjs/terminus`](https://docs.nestjs.com/reliability/terminus.md).
- Tareas programadas: [`@nestjs/schedule`](https://docs.nestjs.com/application/task-scheduling.md). Reintentos y timeouts: [`@nestjs/resilience`](https://docs.nestjs.com/reliability/resilience.md).
- Idempotencia: [`@nestjs/idempotency`](https://docs.nestjs.com/reliability/idempotency.md). Webhooks: [`@nestjs/webhooks`](https://docs.nestjs.com/http/webhooks.md).

Este proyecto es **CommonJS** (generado con `nest new --type cjs`, que es la variante con Jest). Los paquetes de Nest son solo ESM y se cargan mediante `require(esm)`, que necesita Node.js 20.19+ o 22.12+. En consecuencia:
- Los imports relativos van **sin** extensión (`import { AppService } from './app.service'`).
- No uses `import.meta`; `__dirname` está disponible.
- No añadas `"type": "module"` al `package.json`.

## Arquitectura hexagonal (Ports & Adapters)

```
src/
  main.ts
  app.module.ts
  shared/
    domain/            Result, errores de dominio base
    infrastructure/    config, filtros de excepciones, base de datos
  modules/
    <contexto>/        products, customers, transactions, deliveries, payment-gateway
      domain/          entidades, value objects, puertos (interfaces) y errores del contexto
      application/     casos de uso
      infrastructure/
        http/          controllers y DTOs
        persistence/   entidades del ORM, repositorios y mappers dominio ↔ ORM
        gateways/      adaptadores a servicios externos
      <contexto>.module.ts
```

- `domain/` no importa nada de Nest, del ORM ni de librerías HTTP.
- `application/` depende solo de `domain/`. Los casos de uso reciben los puertos por inyección, registrados con un token (`Symbol`) y `useClass` en el módulo.
- El lint hace cumplir estas dos reglas (`no-restricted-imports` en `.oxlintrc.json`): falla si `domain/` o `application/` importan `@nestjs/*`, el ORM, librerías HTTP o `infrastructure/`, o si `domain/` importa `application/`. Si añades una librería de infraestructura, súmala a esa lista.
- Los **controllers no contienen lógica de negocio**: validan la entrada con DTOs, llaman a un caso de uso y traducen el resultado a HTTP.
- Como `application/` no puede importar Nest, los casos de uso son clases sin decoradores que reciben los puertos por constructor. El módulo los registra con `useFactory` e `inject: [TOKEN_DEL_PUERTO]` (ver `products.module.ts`). El adaptador del puerto se registra con `{ provide: TOKEN, useClass: Adaptador }`.
- Los puertos de lectura devuelven `null` en el carril de éxito cuando algo no existe; el caso de uso decide si eso es un error (`NotFoundError`). Los errores de cada contexto se crean con funciones de `domain/<entidad>.errors.ts` (`productNotFound(id)`).
- Las respuestas HTTP son clases `*Response` con un `static from(entidad)` en `infrastructure/http/`; nunca se devuelve la entidad de dominio ni la del ORM.
- Los ids de ruta se validan con `uuidParam('INVALID_<RECURSO>_ID')` de `src/shared/infrastructure/http/uuid-param.pipe.ts`, que responde 400 con el mismo cuerpo que los errores de dominio.
- **Validación de las peticiones con Zod**, no con class-validator. Cada body o query declara un esquema en `infrastructure/http/<recurso>.schemas.ts` y se usa con `@Body({ schema })`. El `StandardSchemaValidationPipe` de Nest está registrado como `APP_PIPE` en `AppModule` (así también valida en los e2e) y responde 400 con `{ statusCode, code: 'INVALID_REQUEST', message, errors: [{ field, message }] }`.
  - Usa `z.strictObject` para rechazar campos desconocidos, `.partial()` para los PATCH (con `.refine` si debe venir al menos un campo) y `.nullable()` solo donde `null` tenga sentido.
  - El tipo del body (`z.infer`) se importa con `import { type ... }`: con `emitDecoratorMetadata`, un tipo en la firma de un método decorado tiene que ser solo de tipo.
  - El esquema valida la forma; el dominio vuelve a validar y normalizar en `create`.
- La hora, los ids nuevos y las esperas llegan a los casos de uso por los puertos `Clock` (`CLOCK`), `IdGenerator` (`ID_GENERATOR`) y `Delay` (`DELAY`) de `src/shared/domain/`, que `RuntimeModule` provee globalmente; en los tests se pasan objetos fijos. Los casos de uso se registran con `provideUseCase(CasoDeUso, [TOKENS...])` de `src/shared/infrastructure/provide-use-case.ts`, con los tokens en el orden del constructor.
- Las escrituras que dependen del estado (upsert, cambios solo si algo sigue `PENDING`) se hacen en **una sola sentencia** condicionada (`ON CONFLICT`, `UPDATE … WHERE status = …`), no leyendo y luego escribiendo, para que sean atómicas frente a peticiones concurrentes.
- Las entidades del ORM no salen de `infrastructure/`; siempre se mapean a entidades de dominio.

## Railway Oriented Programming

- Usa `Result<T, E>` de `src/shared/domain/result.ts`:
  - `ok(value)` y `fail(error)` crean el resultado; `result.ok` distingue el carril.
  - `map` transforma el valor, `mapError` transforma el error, `flatMap` encadena un paso que puede fallar y `flatMapAsync` encadena uno asíncrono. En el carril de fallo se saltan y el error pasa intacto.
  - `match({ ok, fail })` sale del carril devolviendo un valor plano.
  - `combine([...])` une resultados independientes (por ejemplo, las validaciones de varios campos) y falla con el primer error.
  - `fromPromise(promise, toError)` convierte una promesa que puede rechazarse (ORM, HTTP) en un `Result`.
- Los errores de negocio son valores de `src/shared/domain/domain-error.ts`, no `Error`: se devuelven y nunca se lanzan. Cada uno tiene un `code` estable en `UPPER_SNAKE_CASE` (`PRODUCT_NOT_FOUND`) y un `message`. Usa la clase según el tipo de fallo:

  | Clase | Cuándo | HTTP |
  |---|---|---|
  | `ValidationError` | La entrada no cumple forma o rango | 400 |
  | `NotFoundError` | El recurso no existe | 404 |
  | `ConflictError` | Choca con el estado actual (referencia duplicada) | 409 |
  | `BusinessRuleError` | Entrada válida que una regla de negocio prohíbe (stock insuficiente) | 422 |
  | `ExternalServiceError` | La pasarela u otro servicio externo falla o rechaza | 502 |
  | `UnexpectedError` | Lo que no debería pasar (caída de la base de datos) | 500 |

- Los casos de uso devuelven `Promise<Result<T, DomainError>>` y encadenan pasos con `flatMap`/`flatMapAsync`; no usan `throw` ni `try`/`catch` para errores de negocio.
- Los adaptadores convierten las excepciones externas (red, ORM, pasarela) en `Result` fallidos con `fromPromise` y un error de dominio.
- Los controllers salen del carril con `unwrapOrThrow` de `src/shared/infrastructure/http/domain-error.mapper.ts`, que devuelve el valor o lanza la `HttpException` del error: `return unwrapOrThrow(await this.getProduct.execute(id))`. El cuerpo del error es `{ statusCode, code, message }`; en los 502 y 500 el mensaje es genérico, para no exponer detalles internos.

## Configuración

- Las variables de entorno se validan al arrancar con el esquema de Zod de `src/shared/infrastructure/config/env.schema.ts`. Toda variable nueva se añade ahí, a `.env.example` y a `test/fixtures/env.ts`.
- El código inyecta `AppConfig` (acceso tipado y agrupado); nunca lee `process.env` ni usa `ConfigService` directamente.
- Las opciones de otros módulos que dependan de la configuración usan `forRootAsync` con `AppConfig` inyectado.
- Los tests usan solo valores falsos (`test/fixtures/env.ts`); los e2e los cargan con `test/setup-env.ts`.

## Persistencia (TypeORM)

- La conexión vive en `src/shared/infrastructure/database/`: `typeorm-options.ts` con las opciones comunes, `database.module.ts` para la app y `data-source.ts` para el CLI de TypeORM.
- Las entidades del ORM se llaman `*.orm-entity.ts` y viven en `modules/<contexto>/infrastructure/persistence/`. Cada módulo las registra con `TypeOrmModule.forFeature`; el CLI las encuentra por ese patrón de nombre.
- Las entidades del ORM no son las de dominio: un mapper (`*.mapper.ts`, con `toDomain` y `toPersistence`) convierte entre ambas, y los repositorios implementan los puertos del dominio devolviendo `Result`.
- Las entidades de dominio tienen constructor privado y dos formas de construirse: `create(props)`, que valida las invariantes y devuelve `Result<Entidad, ValidationError>`, y `restore(props)`, que solo usan los mappers con filas que ya eran válidas. Las validaciones simples están en `src/shared/domain/guards.ts`.
- Las propiedades van en camelCase y las columnas en snake_case: lo resuelve `SnakeNamingStrategy`, así que no escribas `name` en `@Column`.
- Los ids son `uuid` generados por la aplicación (`@PrimaryColumn('uuid')`), no por la base de datos.
- Los montos son `bigint` con `bigintTransformer`, para leerlos como `number`; las cantidades y el stock, `integer`.
- Toda restricción, índice y clave foránea lleva un nombre explícito (`<tabla>_<columna>_unique`, `_fkey`, `_index`, o la regla en las `CHECK`). Las claves foráneas usan `ON DELETE RESTRICT`.
- Las relaciones uno a uno se declaran con `@ManyToOne` más una restricción `@Unique` con nombre: `@OneToOne` añade otra restricción única con un nombre generado.
- **El esquema solo cambia con migraciones** en `src/shared/infrastructure/database/migrations/`. `synchronize` está desactivado y la app no aplica migraciones al arrancar. Genera la migración con `pnpm migration:generate <ruta>/<Nombre>`, revísala y aplícala con `pnpm migration:run`. Nunca edites una migración ya fusionada en `develop`: crea otra.
- Cada migración debe tener un `down` que la revierta. `pnpm migration:check` (también en CI) falla si una entidad cambió sin su migración.
- Los logs de la base de datos pasan por `RedactedTypeOrmLogger`: registra los errores y las consultas lentas **sin sus parámetros**, porque los loggers de TypeORM imprimen los valores (emails, teléfonos, direcciones). No lo sustituyas ni actives `logging: true`.
- El seed vive en `src/shared/infrastructure/database/seeds/` (`pnpm seed`), valida cada producto con `Product.create` y se puede repetir sin tocar el stock. Las imágenes del catálogo las sirve el frontend desde `apps/frontend/public/products/`.
- Los e2e preparan los datos con `test/fixtures/database.ts` (`truncateAll`, `insertPurchase`).
- Los e2e usan la base de datos `payments_test` de `docker-compose.yml`; `test/global-setup.ts` le aplica las migraciones antes de empezar y se ejecutan en serie (`maxWorkers: 1`) porque comparten la base de datos. En CI, el workflow del backend levanta un PostgreSQL propio. Los *builders* de props de cada entidad están en `test/fixtures/entities.ts`.

## Datos y seguridad

- Montos siempre enteros en centavos de COP.
- Las operaciones de stock (reservar, reducir, liberar) son atómicas y van dentro de una transacción de base de datos.
- Nunca registres en logs el token de tarjeta, las llaves de la pasarela ni datos personales completos.
- **Pasarela de pagos** (`modules/payment-gateway/`): el resto de la app solo conoce el puerto `PaymentGatewayPort` (token `PAYMENT_GATEWAY`), que exporta `PaymentGatewayModule`.
  - `GatewayHttpClient` es el único que habla HTTP. Usa el `fetch` de Node, inyectado con el token `FETCH` para simularlo en los tests, y corta cada llamada a los `PAYMENT_TIMEOUT_MS`.
  - Todo fallo llega como `ExternalServiceError`: `PAYMENT_GATEWAY_TIMEOUT`, `_UNAVAILABLE` (red o 5xx), `_REJECTED` (4xx), `_NOT_FOUND` (404) o `_INVALID_RESPONSE` (el cuerpo no cumple su esquema de Zod).
  - Sus logs llevan solo la operación, el estado HTTP, el tipo de error y los nombres de los campos rechazados; nunca cabeceras, cuerpos ni valores.
  - **Lo que el navegador no puede pedir a la pasarela** (sus respuestas no traen cabeceras CORS) lo expone el propio módulo: `GET /payment-terms` (`GetPaymentTermsUseCase`), con los contratos que el comprador acepta, su token y su enlace; y `GET /card-encryption-key` (`GetCardEncryptionKeyUseCase`), con la llave RSA pública con la que el navegador cifra la tarjeta. La tarjeta sigue yendo del navegador a la pasarela sin pasar por aquí.
  - La firma de integridad (`integrity-signature.ts`) se calcula solo en el servidor, con el monto que calculó el servidor.
  - La tarjeta se tokeniza en el navegador con la llave pública; el backend nunca recibe el número de la tarjeta.
  - **Un pago se envía una sola vez.** Antes de llamar a la pasarela, `claimForPayment` marca `payment_requested_at` con un `UPDATE` condicionado (transacción `PENDING`, sin enviar, reserva `ACTIVE` y vigente). Solo si la pasarela rechaza la petición (4xx) se libera la marca; tras un timeout o un error 5xx se mantiene, porque el pago pudo crearse. Una reserva cuya transacción tiene `payment_requested_at` ya no caduca.
  - **Finalizar** (`FinalizeTransactionUseCase`) es la única forma de aplicar un estado final: la usan el pago (B10), la consulta (B12) y el webhook (B13). `settlementFor` decide qué pasa con la reserva, el stock y la entrega; el repositorio lo aplica en una transacción de base de datos con `SELECT … FOR UPDATE` sobre la transacción, y no hace nada si ya no está `PENDING`.
  - **Reservas vencidas:** `ExpireReservationsUseCase` las libera (transacción `ERROR`) solo si el pago nunca se pidió (`onlyIfUnsent`). Lo usan `GET /transactions/:id` y `ReservationExpiryJob` (`@nestjs/schedule`, cada minuto, sin solaparse, hasta 100 por ejecución).
  - **Webhook:** `GatewayEventVerifier` (puerto `PaymentEventVerifier`) recalcula el checksum con las propiedades que el propio evento declara firmadas, el `timestamp` y `PAYMENT_EVENTS_SECRET`, y lo compara en tiempo constante. `HandlePaymentEventUseCase` busca la transacción por referencia, ignora las ajenas o con otro monto, guarda el id externo si faltaba y finaliza con B11. `@nestjs/webhooks` no encaja: firma el cuerpo crudo con HMAC.
  - En los e2e, la pasarela se simula sustituyendo `FETCH` (así se prueba también el adaptador) y `DELAY` (para no esperar), con `FakeGateway` de `test/fixtures/fake-gateway.ts`.
- Los montos de una compra solo se calculan con `purchaseAmounts` (`modules/transactions/domain/transaction.ts`): la usan `Transaction.open` y la cotización (`QuotePurchaseUseCase`, `POST /transactions/quote`), que no crea ni reserva nada.
- Cada endpoint valida casos reales (ids mal formados, cantidades no positivas, recursos inexistentes, estados no permitidos). Los campos desconocidos se rechazan (`z.strictObject`), para que nadie pueda fijar ids, estados o montos desde el body.

## Docker

- `Dockerfile` (multi-stage) se construye desde la raíz: `docker build -f apps/backend/Dockerfile .`. La imagen final solo lleva `dist/` y las dependencias de producción, así que todo lo que la app use al ejecutarse va en `dependencies`, no en `devDependencies`.
- `.dockerignore` de la raíz es una lista blanca. Si el build necesita un archivo nuevo fuera de `src/` (otro `tsconfig`, un asset), añádelo ahí.
- En AWS la imagen corre con el sistema de archivos de solo lectura (`infra/ecs.tf`): la app no debe escribir en disco.
- La imagen no lleva secretos ni `.env`: la configuración entra por el entorno del contenedor. Las migraciones y el seed se ejecutan con la misma imagen como pasos aparte (ver `README.md`).

## Tests

- **Jest** es el framework obligatorio: los mocks son `jest.fn()` y `jest.spyOn()`, no `vi.fn()`. La configuración está en `jest.config.ts` (unitarios) y `test/jest-e2e.json` (e2e).
- Los tests unitarios van junto al código como `*.spec.ts`; los e2e, en `test/`.
- Comandos: `pnpm test`, `pnpm test:cov` y `pnpm test:e2e`.
- Prueba los casos de uso con los puertos simulados, cubriendo tanto el camino `ok` como cada `fail`.
- Cobertura mínima del 80 % en todas las métricas. Se excluyen `main.ts`, los `*.module.ts`, las migraciones y los seeds.

## Estilo

- Prettier con comillas simples y comas finales (`.prettierrc`); lint con `pnpm lint` (oxlint).
- `src/main.ts` crea la app, aplica `configureApp` (`src/shared/infrastructure/http/configure-app.ts`: Helmet, CORS, límite del body, proxy y Swagger) y escucha en `PORT`. Los e2e que necesiten esa configuración llaman también a `configureApp`.
- `HttpExceptionFilter` (`APP_FILTER`) da a todo error la forma `{ statusCode, code, message }`: los que ya la tienen pasan intactos, los HTTP de Nest o de Express reciben un `code` derivado de su estado y el resto es un 500 genérico cuya traza solo va al log.
- El rate limiting (`@nestjs/throttler`, `APP_GUARD`) es de 100 peticiones por minuto e IP. Las rutas que bloquean stock o llaman a la pasarela usan `@Throttle(CHECKOUT_RATE_LIMIT)`; el webhook y los health checks, `@SkipThrottle()`. En los tests está desactivado (`RATE_LIMIT_ENABLED=false`), salvo en `test/security.e2e-spec.ts`.

# backend

API REST del checkout, en NestJS 12 (TypeScript, CommonJS) con arquitectura hexagonal y Railway Oriented Programming.

> La documentación de los endpoints (Swagger) y el modelo de datos se añadirán con las tareas B5 y B14 del [backlog](../../docs/BACKLOG.md).

## Configuración

```bash
cp .env.example .env
```

Copia la plantilla y rellena los valores. La app valida las variables al arrancar y se detiene, indicando cuáles faltan o son inválidas, si algo no cuadra. Solo acepta llaves del entorno sandbox de la pasarela.

| Variable | Obligatoria | Descripción |
|---|---|---|
| `NODE_ENV` | No (`development`) | `development`, `test` o `production` |
| `PORT` | No (`3000`) | Puerto HTTP |
| `DATABASE_URL` | Sí | URL de PostgreSQL |
| `PAYMENT_API_URL` | Sí | URL HTTPS de la API sandbox de la pasarela |
| `PAYMENT_PUBLIC_KEY` | Sí | Llave pública sandbox (`pub_...`) |
| `PAYMENT_PRIVATE_KEY` | Sí | Llave privada sandbox (`prv_...`) |
| `PAYMENT_INTEGRITY_SECRET` | Sí | Secreto para la firma de integridad de las transacciones |
| `PAYMENT_EVENTS_SECRET` | Sí | Secreto para validar los eventos (webhooks) |
| `BASE_FEE_IN_CENTS` | Sí | Tarifa base, en centavos de COP |
| `DELIVERY_FEE_IN_CENTS` | Sí | Tarifa de envío, en centavos de COP |
| `RESERVATION_TTL_MINUTES` | No (`15`) | Minutos que dura una reserva de stock sin pago enviado |
| `CORS_ORIGINS` | No (`http://localhost:5173`) | Orígenes permitidos, separados por comas |

## Base de datos

PostgreSQL con TypeORM. Desde la raíz del repositorio, `docker compose up -d` levanta la base de datos local (`payments`) y la de los tests e2e (`payments_test`).

El esquema solo cambia mediante migraciones versionadas, en `src/shared/infrastructure/database/migrations/`. La app nunca sincroniza el esquema ni aplica migraciones al arrancar: se aplican con `pnpm migration:run`, y los tests e2e las aplican solos a `payments_test` antes de empezar.

```bash
pnpm migration:generate src/shared/infrastructure/database/migrations/CreateProducts
```

Genera una migración con las diferencias entre las entidades y el esquema actual de la base de datos de desarrollo. Revísala antes de aplicarla.

## Scripts

Desde esta carpeta, o desde la raíz con `pnpm --filter backend <script>`:

| Script | Qué hace |
|---|---|
| `pnpm start:dev` | API en modo watch en `http://localhost:3000` |
| `pnpm build` | Compila a `dist/` |
| `pnpm start:prod` | Ejecuta la versión compilada |
| `pnpm test` | Tests unitarios (Jest) |
| `pnpm test:cov` | Tests con cobertura; falla por debajo del 80 % |
| `pnpm test:e2e` | Tests end-to-end contra `payments_test`; aplican antes las migraciones |
| `pnpm lint` | Lint con oxlint |
| `pnpm format` | Formato con Prettier |
| `pnpm format:check` | Comprueba el formato sin cambiar archivos |
| `pnpm migration:generate <ruta>` | Genera una migración a partir de los cambios en las entidades |
| `pnpm migration:create <ruta>` | Crea una migración vacía para escribirla a mano |
| `pnpm migration:run` | Aplica las migraciones pendientes |
| `pnpm migration:revert` | Revierte la última migración |
| `pnpm migration:show` | Lista las migraciones y si están aplicadas |
| `pnpm migration:run:prod` | Aplica las migraciones desde `dist/`, sin ts-node (despliegue) |

Las convenciones de código y de arquitectura están en [`AGENTS.md`](AGENTS.md).

# backend

API REST del checkout, en NestJS 12 (TypeScript, CommonJS) con arquitectura hexagonal y Railway Oriented Programming.

> La documentación de los endpoints (Swagger) se añadirá con la tarea B14 del [backlog](../../docs/BACKLOG.md).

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
| `PAYMENT_TIMEOUT_MS` | No (`10000`) | Espera máxima de cada llamada a la pasarela, en milisegundos (1000-60000) |
| `BASE_FEE_IN_CENTS` | Sí | Tarifa base, en centavos de COP |
| `DELIVERY_FEE_IN_CENTS` | Sí | Tarifa de envío, en centavos de COP |
| `RESERVATION_TTL_MINUTES` | No (`15`) | Minutos que dura una reserva de stock sin pago enviado |
| `CORS_ORIGINS` | No (`http://localhost:5173`) | Orígenes permitidos, separados por comas |
| `TRUST_PROXY_HOPS` | No (`0`) | Proxies delante de la API; `1` detrás de un balanceador, para que el rate limiting vea la IP del cliente |
| `RATE_LIMIT_ENABLED` | No (`true`) | Activa el rate limiting por IP |

## Base de datos

PostgreSQL con TypeORM. Desde la raíz del repositorio, `docker compose up -d` levanta la base de datos local (`payments`) y la de los tests e2e (`payments_test`).

El esquema solo cambia mediante migraciones versionadas, en `src/shared/infrastructure/database/migrations/`. La app nunca sincroniza el esquema ni aplica migraciones al arrancar: se aplican con `pnpm migration:run`, y los tests e2e las aplican solos a `payments_test` antes de empezar.

```bash
pnpm migration:generate src/shared/infrastructure/database/migrations/CreateProducts
```

Genera una migración con las diferencias entre las entidades y el esquema actual de la base de datos de desarrollo. Revísala antes de aplicarla. `pnpm migration:check` falla si alguna entidad cambió sin su migración; el CI lo ejecuta en cada PR.

```bash
pnpm seed
```

Carga el catálogo de productos ficticios. Se puede repetir: actualiza los textos, el precio y la imagen, pero nunca toca el stock ni las reservas. Las imágenes son WebP de 800 × 800 y las sirve el frontend desde `apps/frontend/public/products/`.

## Endpoints

La documentación OpenAPI está en `/docs` (Swagger UI) y `/docs-json`.

Todos los errores responden con el cuerpo `{ statusCode, code, message }`, donde `code` es un identificador estable (`PRODUCT_NOT_FOUND`), nunca con una traza. Las rutas desconocidas responden 404 `NOT_FOUND`, un JSON mal formado 400 `BAD_REQUEST` y un body de más de 10 kB 413 `PAYLOAD_TOO_LARGE`. Una tarea programada libera cada minuto las reservas vencidas de compras que nunca se enviaron a la pasarela.

Una petición que no cumple su esquema responde 400 `INVALID_REQUEST` y añade `errors: [{ field, message }]`. Los campos desconocidos se rechazan. Los montos están en centavos de COP.

| Método y ruta | Respuesta | Errores |
|---|---|---|
| `GET /health` | Liveness: `{ status: 'ok' }` sin tocar la base de datos | — |
| `GET /ready` | Readiness: comprueba la base de datos. Tras `SIGTERM` responde 503 durante 2 s, para que el balanceador deje de enviar tráfico | 503 |
| `GET /payment-terms` | Los contratos de la pasarela que el comprador acepta antes de pagar: `endUserPolicy` y `personalDataAuth`, cada uno con `token` y `permalink` | 502 si la pasarela falla |
| `GET /card-encryption-key` | `{ publicKey }`: la llave RSA pública (PEM) de la pasarela, con la que el navegador cifra la tarjeta antes de tokenizarla | 502 si la pasarela falla |
| `GET /products` | Catálogo ordenado por nombre, con `stock`, `reservedStock` y `availableStock` | — |
| `GET /products/:id` | Un producto | 400 `INVALID_PRODUCT_ID` si el id no es un UUID, 404 `PRODUCT_NOT_FOUND` |
| `GET /products/:id/stock` | Solo `productId`, `stock`, `reservedStock` y `availableStock`, para refrescar el stock | Los mismos |
| `POST /customers` | Crea el cliente (201) o, si el email ya existe, actualiza su nombre y teléfono y conserva su id (200). Body: `fullName`, `email`, `phone` | 400 `INVALID_REQUEST` |
| `GET /customers/:id` | Un cliente | 400 `INVALID_CUSTOMER_ID`, 404 `CUSTOMER_NOT_FOUND` |
| `GET /deliveries/:id` | Una entrega, con `editable` | 400 `INVALID_DELIVERY_ID`, 404 `DELIVERY_NOT_FOUND` |
| `POST /transactions/quote` | Cotiza una compra sin crearla ni reservar nada, para el resumen. Body: `productId` y `quantity` (1-10). Devuelve 200 con `unitPriceInCents` y el desglose `amounts`, calculado igual que al comprar | 400 `INVALID_REQUEST`, 404 `PRODUCT_NOT_FOUND`, 409 `INSUFFICIENT_STOCK` |
| `POST /transactions` | Abre una compra `PENDING`: calcula los montos en el servidor, reserva las unidades (sin tocar `stock`) y crea la entrega. Body: `productId`, `customerId`, `quantity` (1-10) y `delivery` (`address`, `city`, `region`, `postalCode` opcional). Devuelve 201 con la referencia, el desglose `amounts`, `reservationExpiresAt` y la entrega | 400 `INVALID_REQUEST`, 404 `PRODUCT_NOT_FOUND` / `CUSTOMER_NOT_FOUND`, 409 `INSUFFICIENT_STOCK` |
| `POST /transactions/:id/payment` | Cobra la compra una sola vez con el token de la tarjeta. Body: `cardToken`, `installments` (1-36), `acceptanceToken` y `personalDataAuthToken`. Envía el monto calculado por el servidor, firmado, y consulta el estado unos segundos. Si el pago termina en ese tiempo, lo finaliza: con `APPROVED` reduce el stock y asigna la entrega; con `DECLINED`, `ERROR` o `VOIDED` libera la reserva y cancela la entrega. Devuelve 200 con `externalId`, `status` y `statusMessage` (`PENDING` si la pasarela aún no terminó) | 400, 404 `TRANSACTION_NOT_FOUND`, 409 `TRANSACTION_ALREADY_PROCESSED` / `RESERVATION_EXPIRED`, 502 `PAYMENT_GATEWAY_*` |
| `GET /transactions/:id` | La compra con su estado, `statusMessage`, `paymentSent` (si el pago ya se pidió a la pasarela), montos, reserva y entrega, para retomar el flujo tras recargar. Si sigue `PENDING` y se envió, consulta la pasarela y la finaliza; si nunca se envió y la reserva venció, la marca `ERROR` y libera las unidades | 400 `INVALID_TRANSACTION_ID`, 404 `TRANSACTION_NOT_FOUND` |
| `POST /webhooks/payments` | Recibe los eventos de la pasarela. Valida el checksum con `PAYMENT_EVENTS_SECRET` y, para `transaction.updated`, aplica el estado a la transacción con esa referencia (idempotente). Responde 200 a todo evento verificado, aunque no cambie nada | 400 `INVALID_EVENT` / `INVALID_EVENT_SIGNATURE` |
| `PATCH /deliveries/:id` | Corrige la dirección mientras la transacción siga `PENDING`. Body: cualquier subconjunto de `address`, `city`, `region` y `postalCode` (`null` lo quita) | 400 `INVALID_REQUEST`, 404, 409 `DELIVERY_NOT_EDITABLE` |

No hay endpoints para crear ni editar productos: el catálogo se carga con el seed.

```json
{
  "id": "5b3c8a1e-2f4d-4e6a-9b7c-1d2e3f4a5b01",
  "name": "Audífonos inalámbricos Nébula",
  "description": "Audífonos de diadema con cancelación activa de ruido…",
  "priceInCents": 24990000,
  "currency": "COP",
  "stock": 15,
  "reservedStock": 2,
  "availableStock": 13,
  "imageUrl": "/products/wireless-headphones.webp"
}
```

### Seguridad

- **Helmet:** cabeceras de seguridad (CSP, HSTS, `nosniff`, `frame-ancestors`), sin `X-Powered-By`.
- **CORS:** solo los orígenes de `CORS_ORIGINS`, con los métodos `GET`, `POST` y `PATCH`.
- **Rate limiting** por IP (`@nestjs/throttler`): 100 peticiones por minuto en general, y 10 por minuto para `POST /transactions` y `POST /transactions/:id/payment`, porque cada compra bloquea stock y cada pago llama a la pasarela. Al pasarse responde 429 `TOO_MANY_REQUESTS` con `Retry-After`. No se limitan el webhook, que ya protege el checksum, ni los health checks. Los contadores viven en memoria: con más de una instancia harían falta en Redis.
- **Body** JSON de 10 kB como máximo.
- **Logs** en JSON en producción. Ni las peticiones ni las cabeceras se registran, y los errores inesperados se registran con su traza solo en el servidor.

## Modelo de datos

```mermaid
erDiagram
    products ||--o{ stock_reservations : "reserva unidades"
    products ||--o{ transactions : "se compra en"
    customers ||--o{ transactions : "hace"
    transactions ||--o| stock_reservations : "aparta stock con"
    transactions ||--o| deliveries : "se envía con"

    products {
        uuid id PK
        varchar name
        varchar description
        bigint price_in_cents "mayor que 0"
        integer stock "unidades físicas"
        integer reserved_stock "0 <= reserved_stock <= stock"
        varchar image_url
        timestamptz created_at
        timestamptz updated_at
    }
    stock_reservations {
        uuid id PK
        uuid product_id FK
        uuid transaction_id FK "único"
        integer quantity "mayor que 0"
        enum status "ACTIVE, CONSUMED, RELEASED"
        timestamptz expires_at
        timestamptz created_at
        timestamptz updated_at
    }
    customers {
        uuid id PK
        varchar full_name
        varchar email "único, en minúsculas"
        varchar phone
        timestamptz created_at
        timestamptz updated_at
    }
    transactions {
        uuid id PK
        varchar reference "único"
        enum status "PENDING, APPROVED, DECLINED, ERROR, VOIDED"
        integer quantity "mayor que 0"
        bigint product_amount_in_cents
        bigint base_fee_in_cents
        bigint delivery_fee_in_cents
        bigint total_in_cents "suma de los tres anteriores"
        varchar external_id "id de la pasarela, único, nulo hasta enviar el pago"
        uuid customer_id FK
        uuid product_id FK
        timestamptz created_at
        timestamptz updated_at
    }
    deliveries {
        uuid id PK
        uuid transaction_id FK "único"
        varchar address
        varchar city
        varchar region
        varchar postal_code "opcional"
        enum status "PENDING, ASSIGNED, CANCELLED"
        timestamptz created_at
        timestamptz updated_at
    }
```

- **Stock:** lo que se puede vender es `stock - reserved_stock`. Al crear una transacción se reservan unidades (`reserved_stock` sube y el `stock` no cambia). Si el pago se aprueba, bajan los dos; si falla o la reserva vence, solo baja `reserved_stock`.
- **Montos:** en centavos de COP, como `bigint` para que ningún total se desborde. La base de datos comprueba que el total sea la suma del monto del producto y las tarifas.
- **Tarjeta:** ninguna tabla guarda el número, el CVC, el titular, el vencimiento ni el token.
- **Integridad:** cada restricción tiene nombre (`products_reserved_stock_within_stock`, `transactions_total_is_sum`, …), y las claves foráneas usan `ON DELETE RESTRICT` para que no se pueda borrar nada de lo que dependa una compra.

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
| `pnpm migration:check` | Falla si las entidades y las migraciones no coinciden |
| `pnpm migration:run:prod` | Aplica las migraciones desde `dist/`, sin ts-node (despliegue) |
| `pnpm seed` | Carga los productos de ejemplo; se puede repetir |
| `pnpm seed:prod` | Igual que `seed`, desde `dist/` (despliegue) |

## Docker

`Dockerfile` construye la imagen de producción. Se construye desde la raíz del repositorio, porque necesita el workspace de pnpm y su lockfile:

```bash
docker build -f apps/backend/Dockerfile -t payments-backend .
```

- **Multi-stage:** la etapa `build` instala todas las dependencias, compila y separa las de producción con `pnpm deploy --prod`; la final solo lleva Node, `dist/` y esas dependencias. Pesa unos 80 MB comprimida.
- **Sin root:** corre como el usuario `node` de la imagen oficial. Tampoco lleva npm, npx ni corepack, que no hacen falta para ejecutar la app.
- **Sin secretos:** `.dockerignore` (en la raíz) funciona como lista blanca, así que ningún `.env` llega al contexto de build. Toda la configuración entra por variables de entorno al arrancar el contenedor (ver `.env.example`).
- **TLS con RDS:** la imagen incluye las CA de Amazon RDS en `/etc/ssl/certs/rds-global-bundle.pem`. En AWS, `DATABASE_URL` termina en `?sslmode=verify-full&sslrootcert=<esa ruta>`, así que la API verifica el certificado y el nombre del servidor (ver `infra/`).
- **Salud y apagado:** el `HEALTHCHECK` consulta `/health`. Node es el PID 1 y recibe `SIGTERM`: `/health` responde 503 durante 2 s y después Nest cierra las conexiones.

Las migraciones y el seed se ejecutan con la misma imagen, como un paso aparte del despliegue y nunca al arrancar la app:

```bash
docker run --rm -e DATABASE_URL=... payments-backend node node_modules/typeorm/cli.js -d dist/shared/infrastructure/database/data-source.js migration:run
```

```bash
docker run --rm -e DATABASE_URL=... payments-backend node dist/shared/infrastructure/database/seeds/run-seeds.js
```

Para arrancar la API en local contra el PostgreSQL de `docker compose`:

```bash
docker run --rm --env-file apps/backend/.env -e DATABASE_URL=postgresql://payments:payments@host.docker.internal:5432/payments -p 3000:3000 payments-backend
```

El CI construye la imagen en cada PR del backend y comprueba que no corre como root.

## Tests y cobertura

Resultado de `pnpm test:cov` y `pnpm test:e2e` al cerrar B15:

| Suite | Archivos | Tests |
|---|---|---|
| Unitarios | 64 | 418 |
| End-to-end, contra PostgreSQL real | 13 | 97 |

| Métrica | Cobertura | Umbral |
|---|---|---|
| Sentencias | 99,35 % | 80 % |
| Ramas | 100 % | 80 % |
| Funciones | 100 % | 80 % |
| Líneas | 99,31 % | 80 % |

- `jest.config.ts` fija el umbral del 80 % en las cuatro métricas: `pnpm test:cov` y el CI fallan si alguna baja de ahí.
- La cobertura cuenta todo `src/`, salvo el arranque (`main.ts`), la configuración de la CLI de TypeORM, los módulos de Nest (solo conectan piezas), las migraciones y los seeds.
- Las únicas líneas sin cubrir son los tokens de inyección de los puertos (`export const CLOCK = Symbol('Clock')` y similares). Solo los usan los módulos, que los tests unitarios no cargan; los e2e sí los recorren.
- Los e2e levantan la aplicación completa contra la base `payments_test` y simulan la pasarela, sin llamadas reales.

Las convenciones de código y de arquitectura están en [`AGENTS.md`](AGENTS.md).

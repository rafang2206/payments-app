# Backlog de implementación

Plan por fases del checkout de un producto con pago con tarjeta a través de una pasarela externa (sandbox).

## Convenciones

| Prefijo | Área |
|---|---|
| `B#` | Backend (NestJS) |
| `F#` | Frontend (React + Redux) |
| `I#` | Infraestructura, CI/CD, documentación |

**Estados:** `⬜ Pendiente` → `🟦 En progreso` → `🟨 En revisión` (PR abierto) → `✅ Hecho`

**Ramas:** `feature/<ID>-descripcion-corta` (ej. `feature/B1-jest-setup`), con un PR hacia `develop` por tarea.
**Commits:** `<tipo>(<ID>): mensaje` (ej. `feat(B6): add products endpoint`).

### Definición de hecho (aplica a todas las tareas)

- Incluye sus tests unitarios con Jest; la cobertura del proyecto no baja del 80 %.
- Lint y CI en verde.
- Ningún archivo menciona el nombre de la pasarela; ningún secreto entra al repo.
- En el backend, los casos de uso devuelven `Result` (ROP) y los controllers no contienen lógica de negocio.

---

## Tablero

### Fase 0 — Preparación de la base

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| I8 | Instrucciones para agentes de IA: `CLAUDE.md` y `AGENTS.md` en raíz, backend y frontend, y skills sin duplicar | — | ✅ Hecho |
| I1 | Limpiar el repo, completar el README raíz y añadir el workspace de pnpm | I8 | ✅ Hecho |
| B1 | Regenerar el backend en CommonJS con Jest y umbral de cobertura del 80 % | — | ✅ Hecho |
| B2 | Configuración de entorno validada y `.env.example` | B1 | ✅ Hecho |
| F1 | Jest y React Testing Library con umbral del 80 %, y variables de entorno del front | — | ✅ Hecho |
| F2 | Store de Redux Toolkit con persistencia segura en localStorage | F1 | ✅ Hecho |
| I2 | CI con GitHub Actions: lint, tests, cobertura y auditoría de dependencias | B1, F1 | ✅ Hecho |

### Fase 1 — Núcleo del backend

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| B3 | Estructura hexagonal (dominio, aplicación, infraestructura) y tipo `Result` para ROP | B1 | ✅ Hecho |
| B4 | PostgreSQL, ORM, migraciones y `docker-compose` local | B2 | ✅ Hecho |
| B5 | Entidades Product, Customer, Transaction y Delivery, y seed de productos | B3, B4 | ✅ Hecho |
| B6 | Endpoints de productos y stock | B5 | ✅ Hecho |
| B7 | Endpoints de clientes y entregas | B5 | ✅ Hecho |
| B8 | Adaptador de la pasarela de pagos (sandbox) | B3 | ✅ Hecho |

### Fase 2 — Flujo de pago en el backend

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| B9 | Caso de uso: crear la transacción en `PENDING` y reservar stock | B6, B7 | ✅ Hecho |
| B10 | Caso de uso: procesar el pago con la pasarela | B8, B9 | ✅ Hecho |
| B11 | Caso de uso: finalizar la transacción (estado, stock y entrega) | B10 | ✅ Hecho |
| B12 | `GET /transactions/:id` con sincronización del estado | B11 | ✅ Hecho |
| B13 | Webhook de eventos de la pasarela con validación de firma (opcional) | B11 | ✅ Hecho |
| B14 | Swagger, validación global, errores, health check y seguridad OWASP | B6 | ✅ Hecho |

### Fase 3 — Frontend del checkout

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| F3 | Layout mobile-first, design tokens y componentes base | F1 | ✅ Hecho |
| F4 | Pantalla 1: producto con stock, precio y descripción | F2, F3, B6 | ✅ Hecho |
| F5 | Pantalla 2: modal de tarjeta y entrega con validaciones | F3 | ✅ Hecho |
| F6 | Tokenización de la tarjeta en el cliente y tokens de aceptación | F5 | ✅ Hecho |
| F7 | Pantalla 3: resumen en backdrop | F5 | ✅ Hecho |
| F8 | Integración del pago: cliente, transacción, pago y consulta de estado | F6, F7, B10, B12 | ✅ Hecho |
| F9 | Pantalla 4: estado final y vuelta a la pantalla 5 (producto actualizado) | F8 | ✅ Hecho |
| F10 | Resiliencia: recuperar el paso y la transacción tras recargar | F2, F8 | ✅ Hecho |
| F11 | Pulido responsive, accesibilidad, navegadores e imágenes | F9 | ✅ Hecho |

### Fase 4 — Calidad

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| B15 | Cerrar la cobertura del backend por encima del 80 % en todas las métricas | B14 | ✅ Hecho |
| F12 | Cerrar la cobertura del frontend por encima del 80 % en todas las métricas | F11 | ✅ Hecho |

### Fase 5 — Despliegue y entrega

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| I3 | Dockerfile del backend | B14 | ✅ Hecho |
| I4 | Base de datos en AWS (RDS PostgreSQL) con migraciones y seed | I3 | ✅ Hecho |
| I5 | Despliegue de la API en AWS con HTTPS y Swagger público | I3, I4 | ✅ Hecho |
| I6 | Despliegue del frontend en S3 y CloudFront con cabeceras de seguridad | F11, I5 | ✅ Hecho |
| I7 | README final y colección de Postman | I5, I6, B15, F12 | 🟦 En progreso |

---

## Decisiones de diseño

1. **No se almacena ningún dato de tarjeta.** La tarjeta se tokeniza en el navegador con la llave pública. El número, el CVC, el titular, el vencimiento y el token nunca se guardan: ni en la base de datos, ni en localStorage, ni en el estado persistido de Redux. El token vive solo en memoria y se envía una única vez al backend para el cobro; el backend lo reenvía a la pasarela y lo descarta. Si el usuario recarga antes de pagar, vuelve a introducir la tarjeta.
2. **Reservar stock y reducir stock son operaciones distintas.**
   - Cada producto tiene `stock` (unidades físicas) y `reservedStock` (unidades apartadas por transacciones en curso). Las unidades disponibles para vender son `stock - reservedStock`, y eso es lo que ve el cliente.
   - **Reserva:** al crear la transacción `PENDING` se aparta la cantidad de forma atómica (`reservedStock += cantidad` solo si `stock - reservedStock >= cantidad`). El `stock` no cambia.
   - **Reducción:** solo cuando el pago queda `APPROVED`, en una misma transacción de base de datos: `stock -= cantidad` y `reservedStock -= cantidad`. La reserva queda `CONSUMED`.
   - **Liberación:** si el pago queda `DECLINED`, `ERROR` o `VOIDED`, solo `reservedStock -= cantidad`. La reserva queda `RELEASED`. El `stock` nunca se toca.
   - **Caducidad:** una reserva cuya transacción nunca llegó a enviarse a la pasarela se libera tras `RESERVATION_TTL_MINUTES`. Una transacción ya enviada no caduca: espera el estado final de la pasarela, así que nunca se aprueba un pago sin su unidad apartada.
3. **Los montos se calculan siempre en el servidor**, en centavos de COP. El frontend solo muestra el desglose que devuelve la API.
4. **La API usa la URL de sandbox** (`UAT_SANDBOX_URL`) con las llaves `stagtest`, nunca la de producción.

---

## Detalle y criterios de aceptación

### Fase 0

**I8 — Instrucciones para agentes de IA**

Hoy solo existen `apps/backend/CLAUDE.md` (que importa `AGENTS.md`) y `apps/backend/AGENTS.md`, generados por el CLI de Nest. Problemas detectados:
- `AGENTS.md` dice que los tests corren con Vitest y que los mocks son `vi.fn()`, lo que contradice el requisito de Jest (B1).
- Incluye una sección sobre un servicio de telemetría de pago (NestJS Observe) que no forma parte del proyecto.
- Las skills de Nest están duplicadas byte a byte en `.agents/skills/` y `.claude/skills/`, y no hay instrucciones en la raíz ni en el frontend.

Criterios de aceptación:
- `CLAUDE.md` en la raíz con las reglas globales: este backlog y cómo actualizar estados, convención de ramas y commits, definición de hecho, prohibición de nombrar la pasarela, manejo de secretos, no almacenar datos de tarjeta y reglas de reserva y reducción de stock.
- `apps/backend/AGENTS.md` actualizado: Jest (`jest.fn()`), arquitectura hexagonal con sus carpetas, `Result` y ROP en los casos de uso, controllers sin lógica, ORM y migraciones. Se elimina la sección de Observe y se conserva la referencia a la documentación y los paquetes oficiales de Nest.
- `apps/frontend/CLAUDE.md` con React 19, TanStack Router, Redux Toolkit (Flux), Tailwind mobile-first, Jest con React Testing Library y la regla de no persistir datos de tarjeta.
- `AGENTS.md` como fuente única en cada nivel y `CLAUDE.md` importándolo (`@AGENTS.md`), para que Claude Code y otros agentes lean lo mismo.
- Las skills quedan solo en `.claude/skills/`; se elimina `.agents/skills/`, salvo que se use otro agente que lo necesite.

**I1 — Preparar el repo**
- Workspace de pnpm en la raíz, con scripts para ejecutar `test` y `lint` en ambas apps.
- El README raíz describe el proyecto, la estructura y cómo arrancarlo.
- Revisión: el nombre de la pasarela no aparece en ningún archivo del repo.

**B1 — Jest en el backend**
- El backend se regenera con `nest new --type cjs`, la variante oficial de Nest 12 con Jest (la variante ESM usa Vitest). Los paquetes de Nest, que son solo ESM, se cargan con `require(esm)` (Node.js 20.19+ o 22.12+).
- Se conservan `AGENTS.md` (adaptado a CommonJS), `CLAUDE.md`, `.gitignore` y las skills de `.claude/skills/`.
- `ts-jest` compila sin `isolatedModules` para que los metadatos de inyección de dependencias no cuenten como ramas sin cubrir.
- `pnpm test`, `pnpm test:cov` y `pnpm test:e2e` funcionan.
- `coverageThreshold` global del 80 % en sentencias, ramas, funciones y líneas, excluyendo `main.ts`, módulos, migraciones y seeds.

**B2 — Configuración de entorno**
- `@nestjs/config` con un esquema de Zod: la app no arranca si falta una variable o tiene un valor inválido.
- Variables: `NODE_ENV`, `PORT`, `DATABASE_URL`, `PAYMENT_API_URL`, `PAYMENT_PUBLIC_KEY`, `PAYMENT_PRIVATE_KEY`, `PAYMENT_INTEGRITY_SECRET`, `PAYMENT_EVENTS_SECRET`, `BASE_FEE_IN_CENTS`, `DELIVERY_FEE_IN_CENTS`, `RESERVATION_TTL_MINUTES`, `CORS_ORIGINS`.
- Se rechazan las llaves y secretos de producción, para garantizar que solo se use el sandbox.
- Servicio `AppConfig` con acceso tipado y agrupado (pasarela, tarifas, CORS); el resto del código no lee `process.env`.
- `.env.example` sin valores reales.

**F1 — Tests y entorno del frontend**
- Jest con `jsdom`, `@testing-library/react`, `@testing-library/user-event` y `jest-dom`.
- Transformación con Babel 7 (configurada dentro de `jest.config.js`, sin afectar al build de Vite), con `import.meta.env` reescrito a `process.env` en los tests.
- `pnpm test` y `pnpm test:cov` con umbral del 80 %, y `pnpm typecheck` (`tsc --noEmit`), ya que Babel no comprueba tipos.
- Variables `VITE_API_URL`, `VITE_PAYMENT_API_URL` y `VITE_PAYMENT_PUBLIC_KEY` en un módulo de configuración tipado (`src/shared/config`) que valida al arrancar y rechaza llaves de producción, con `.env.example`.
- Las devtools de TanStack se cargan de forma diferida solo en desarrollo, para que no entren en los tests ni en el bundle de producción.
- ESLint actualizado a la versión 10 que pide `@tanstack/eslint-config`.

**F2 — Store de Redux**
- Redux Toolkit siguiendo Flux: acciones, reducers y selectores, y *thunks* para los efectos.
- *Slices* `products`, `checkout` (paso actual, producto, cantidad, cliente, entrega), `card` (solo en memoria: token, marca, últimos 4 dígitos y cuotas) y `transaction` (id, referencia, estado, desglose).
- La acción `checkoutReset` termina el flujo y limpia también la tarjeta y la transacción.
- Persistencia en localStorage con lista blanca y versión de esquema: el slice `card` queda excluido, así que ningún dato de tarjeta ni el token llegan a localStorage.
- Al cargar se valida la estructura de lo guardado; si es de otra versión, está corrupto o fue manipulado, se descarta y la app empieza de cero. Los fallos del almacenamiento (bloqueado, sin cuota) no rompen la app.
- Tests de los reducers, los selectores y la persistencia.

**I2 — CI**
- Un workflow por app (`.github/workflows/backend.yml` y `frontend.yml`) en cada PR y push hacia `develop` y `main`, filtrado por las rutas de la app.
- Pasos: `pnpm audit --audit-level high`, lint, formato con Prettier, tipos o build, tests con cobertura, e2e en el backend, y build en el frontend.
- El PR falla si la cobertura baja del 80 % o si hay vulnerabilidades `high` o `critical`. El informe de cobertura se sube como artefacto.
- Seguridad: permisos de solo lectura, acciones fijadas por SHA y `persist-credentials: false`.
- Se quitó `@nestjs/mau` del backend (servicio de despliegue que no usamos) porque arrastraba las vulnerabilidades `high` de las dependencias de desarrollo.

### Fase 1

**B3 — Arquitectura hexagonal y ROP**
- Carpetas: `domain/` (entidades, value objects, puertos), `application/` (casos de uso), `infrastructure/` (controllers, repositorios del ORM, adaptadores HTTP).
- Tipo `Result<T, E>` en `src/shared/domain/result.ts` con `ok`, `fail`, `map`, `mapError`, `flatMap`, `flatMapAsync` y `match`, más `combine` y `fromPromise`, con tests.
- Errores de dominio como valores (`ValidationError`, `NotFoundError`, `ConflictError`, `BusinessRuleError`, `ExternalServiceError`, `UnexpectedError`), cada uno con un `code` estable.
- `unwrapOrThrow` y `toHttpException` traducen cada error a su estado HTTP (400, 404, 409, 422, 502, 500) sin exponer detalles internos en los 502 y 500.
- Los controllers solo traducen HTTP ↔ caso de uso.
- El lint impide que `domain/` y `application/` importen Nest, el ORM, librerías HTTP o `infrastructure/`.

**B4 — Base de datos**
- `docker-compose.yml` en la raíz con PostgreSQL 17, escuchando solo en `127.0.0.1`, con las bases de datos `payments` (desarrollo) y `payments_test` (e2e).
- TypeORM 1.x con `@nestjs/typeorm`: `synchronize` desactivado, sin registro de consultas y migraciones versionadas en `src/shared/infrastructure/database/migrations/`.
- Scripts `migration:generate`, `migration:create`, `migration:run`, `migration:revert`, `migration:show` y `migration:run:prod` (desde `dist/`, para el despliegue).
- Los e2e aplican las migraciones a `payments_test` antes de empezar y comprueban la conexión y que no quedan migraciones pendientes. El CI levanta su propio PostgreSQL.

**B5 — Modelo de datos y seed**
- `Product` (id, nombre, descripción, precio en centavos, `stock`, `reservedStock`, imagen), con la restricción `0 <= reservedStock <= stock`.
- `StockReservation` (id, producto, transacción, cantidad, estado: `ACTIVE`, `CONSUMED` o `RELEASED`, vencimiento, fechas).
- `Customer` (id, nombre, email único, teléfono).
- `Transaction` (id, referencia única, estado, cantidad, monto del producto, tarifa base, tarifa de envío, total, id externo de la pasarela, cliente, producto, fechas). Ninguna tabla guarda datos de tarjeta ni el token.
- `Delivery` (id, transacción, dirección, ciudad, región, código postal, estado: `PENDING`, `ASSIGNED` o `CANCELLED`).
- Seed con 3 a 5 productos ficticios con imágenes optimizadas (WebP, tamaño fijo).
- Diagrama del modelo para el README.

Implementación:
- Entidades de dominio con `create` (valida invariantes y devuelve `Result`) y `restore`; entidades del ORM, mappers y un módulo por contexto (`products`, `customers`, `transactions`, `deliveries`).
- Migración `InitialSchema` con restricciones con nombre: `CHECK` de stock, montos y total; `UNIQUE` de email, referencia, id externo y una reserva y una entrega por transacción; claves foráneas con `ON DELETE RESTRICT`. Montos en `bigint`.
- `pnpm migration:check` en CI falla si una entidad cambia sin migración.
- `RedactedTypeOrmLogger`: los errores de la base de datos se registran sin los parámetros de la consulta, para no filtrar datos personales a los logs.
- Seed de 4 productos ficticios, repetible sin tocar el stock, con imágenes WebP de 800 × 800 (6–11 KB) en `apps/frontend/public/products/`.
- e2e de las restricciones contra PostgreSQL y diagrama Mermaid en `apps/backend/README.md`.

**B6 — Productos y stock**
- `GET /products`, `GET /products/:id` y `GET /products/:id/stock` (consulta ligera para refrescar el stock).
- Las respuestas incluyen `stock`, `reservedStock` y `availableStock` (`stock - reservedStock`).
- Un id inexistente o mal formado devuelve 404 o 400.
- No hay endpoint para crear productos.

Implementación:
- Puerto `ProductRepository` con su adaptador de TypeORM; `GET /products/:id/stock` lee solo las columnas de stock.
- Casos de uso `ListProducts`, `GetProduct` y `GetProductStock`, sin dependencias de Nest, registrados con `useFactory`.
- `uuidParam` valida el id antes de llegar al caso de uso: 400 `INVALID_PRODUCT_ID`; 404 `PRODUCT_NOT_FOUND` si no existe. Todos los errores usan el cuerpo `{ statusCode, code, message }`.
- La moneda (`CURRENCY`) pasa a `src/shared/domain/currency.ts`, compartida por todos los contextos.
- Tests unitarios de los casos de uso, el repositorio, el controller y el pipe, y e2e de los tres endpoints contra PostgreSQL.

**B7 — Clientes y entregas**
- `POST /customers`: crea o actualiza el cliente por email (201 o 200).
- `GET /customers/:id`.
- `GET /deliveries/:id` y `PATCH /deliveries/:id` para corregir la dirección mientras la transacción siga en `PENDING` (409 si no).
- Validaciones de email, teléfono y campos obligatorios.

Implementación:
- Validación con Zod (`StandardSchemaValidationPipe` de Nest 12 como `APP_PIPE`), en lugar de class-validator: no añade dependencias, Zod ya validaba el entorno y Swagger lo documenta sin configuración extra. Los campos desconocidos se rechazan y los errores responden 400 `INVALID_REQUEST` con la lista de campos.
- `POST /customers` hace el alta o la actualización en un único `INSERT … ON CONFLICT (email)`: dos peticiones simultáneas con el mismo email nunca crean dos clientes. 201 si es nuevo, 200 si ya existía.
- `PATCH /deliveries/:id` guarda con un `UPDATE` condicionado a que la entrega y su transacción sigan `PENDING`, así que una finalización concurrente del pago gana y la edición responde 409.
- Puertos compartidos `Clock` e `IdGenerator` (`RuntimeModule`) y helper `provideUseCase` para registrar casos de uso sin Nest.
- Tests unitarios de dominio, casos de uso, repositorios y controllers, y e2e de los cuatro endpoints, incluida la concurrencia del alta.

**B8 — Adaptador de la pasarela**
- Puerto `PaymentGatewayPort` y su adaptador HTTP contra la URL de sandbox.
- Funciones: obtener los tokens de aceptación del comercio, crear la transacción con la firma de integridad (SHA256 de referencia, monto en centavos, moneda y secreto) y consultar una transacción por id.
- Todas las llamadas devuelven `Result`; los errores de red, los tiempos de espera y los errores de la pasarela se convierten en errores de dominio.
- La llave privada y los secretos nunca aparecen en logs ni en respuestas.
- Tests con el cliente HTTP simulado.

Implementación:
- Módulo `payment-gateway` con el puerto `PaymentGatewayPort` (`getAcceptanceTokens`, `createCardPayment`, `findTransaction`) y el adaptador `HttpPaymentGateway` sobre `GatewayHttpClient`, que usa el `fetch` nativo de Node, sin dependencias nuevas.
- Tokens de aceptación con `GET /merchants/info` y la llave pública en la cabecera `x-merchant-public-key`. La variante `/merchants/:llave_publica` dejó de estar disponible el 31 de octubre de 2026.
- `POST /transactions` y `GET /transactions/:id` con la llave privada (`Authorization: Bearer`). La firma es el SHA-256 en hexadecimal de referencia + monto en centavos + moneda + secreto de integridad. Los datos del cliente y la dirección de envío son opcionales en el puerto.
- Cada llamada tiene un timeout (`PAYMENT_TIMEOUT_MS`, 10 s por defecto). Las respuestas se validan con Zod, y un estado desconocido se trata como respuesta inválida. Los fallos se traducen a `ExternalServiceError` con códigos `PAYMENT_GATEWAY_*`.
- Sin reintentos automáticos: crear una transacción no es idempotente, y B10 decide cuándo volver a consultar.
- Los logs nunca incluyen cabeceras, cuerpos, llaves, tokens de tarjeta ni datos personales; un test lo comprueba.

### Fase 2

**B9 — Crear la transacción PENDING**
- `POST /transactions` recibe el producto, la cantidad, el id del cliente y los datos de entrega.
- Valida que el producto exista y que la cantidad sea positiva.
- Reserva la cantidad de forma atómica (`reservedStock += cantidad` solo si `stock - reservedStock >= cantidad`) y crea la `StockReservation` en `ACTIVE` con su vencimiento. Si no hay unidades disponibles, responde 409. El `stock` no cambia.
- Calcula el total en el servidor (precio × cantidad + tarifa base + tarifa de envío).
- Guarda la transacción con una referencia única y crea la entrega en `PENDING`.
- Devuelve 201 con el id, la referencia y el desglose de montos.

Implementación:
- `Transaction.open` calcula los montos en el dominio; las tarifas y la duración de la reserva llegan al caso de uso como `CheckoutSettings`, desde la configuración.
- La reserva es un único `UPDATE products SET reserved_stock = reserved_stock + :cantidad WHERE id = :id AND stock - reserved_stock >= :cantidad`, dentro de la misma transacción de base de datos que inserta la transacción, la reserva y la entrega. Si no actualiza ninguna fila, no se guarda nada y responde 409 `INSUFFICIENT_STOCK`. El e2e lanza 8 compras simultáneas sobre 5 unidades: 5 responden 201, 3 responden 409 y `stock` no cambia.
- La referencia es `TX-` más un UUID sin guiones, para que no se repita en una cuenta de sandbox compartida.
- Máximo 10 unidades por compra. El body rechaza montos, estado o referencia (`z.strictObject`).
- Riesgo pendiente: sin autenticación, cualquiera puede abrir compras y bloquear stock hasta que venzan las reservas. Lo mitigan la liberación de reservas vencidas y el rate limiting (B14).

**B10 — Procesar el pago**
- `POST /transactions/:id/payment` recibe el token de la tarjeta, las cuotas y los tokens de aceptación.
- Comprueba que la reserva siga `ACTIVE` y no haya vencido; si no, responde 409 sin llamar a la pasarela. Desde que la transacción se envía, la reserva ya no caduca.
- El token de la tarjeta se reenvía a la pasarela y no se guarda ni se registra en logs.
- Llama a la pasarela y consulta el estado durante un tiempo acotado; si sigue pendiente, responde con `PENDING` y el frontend continúa consultando con B12.
- Es idempotente: una transacción que ya no está en `PENDING`, o que ya tiene id externo, no se vuelve a cobrar (409).

Implementación:
- Nueva columna `transactions.payment_requested_at` (migración `AddTransactionPaymentRequestedAt`). Antes de llamar a la pasarela, un `UPDATE` condicionado la marca solo si la transacción sigue `PENDING`, nunca se envió y su reserva está `ACTIVE` y vigente. Probado con 5 peticiones simultáneas: una responde 200, las demás 409, y la pasarela recibe una sola llamada.
- Si la pasarela rechaza la petición (4xx), no creó nada: se libera la marca y el comprador puede reintentar. Tras un timeout o un 5xx la marca se mantiene, porque el pago pudo crearse: no se vuelve a enviar.
- Se envía el total calculado en B9 con la firma de integridad, el email, el nombre y el teléfono del cliente y la dirección de entrega. El token de la tarjeta no se guarda ni se registra; un e2e revisa todas las tablas.
- Se guarda el id externo y se consulta el estado hasta 5 veces cada 1,5 s (puerto `Delay`). Responde 200 con el último estado de la pasarela. Persistir el estado final y mover el stock es B11.
- Pendiente para B12 y B13: la liberación de reservas vencidas debe excluir las transacciones con `payment_requested_at`. Una transacción marcada sin id externo (timeout al crear) solo se resuelve con el webhook (B13), que trae la referencia.

**B11 — Finalizar la transacción**
- Si el pago queda `APPROVED`: reduce el stock (`stock -= cantidad` y `reservedStock -= cantidad`), la reserva pasa a `CONSUMED` y la entrega a `ASSIGNED`.
- Si queda `DECLINED`, `ERROR` o `VOIDED`: libera la reserva (`reservedStock -= cantidad`, reserva `RELEASED`) sin tocar el `stock`, y la entrega pasa a `CANCELLED`.
- Todo ocurre en una transacción de base de datos.
- Es idempotente: solo actúa sobre reservas `ACTIVE`, así que finalizar dos veces no reduce ni libera dos veces.
- Tests de cada camino del flujo ROP.

Implementación:
- `settlementFor(estado)` en el dominio decide el efecto: `APPROVED` consume la reserva, baja `stock` y `reservedStock` juntos y asigna la entrega; `DECLINED`, `ERROR` y `VOIDED` liberan la reserva (solo baja `reservedStock`) y cancelan la entrega. `PENDING` no cambia nada.
- El repositorio lo aplica en una transacción de base de datos que bloquea la fila de la transacción (`pessimistic_write`). Si ya no está `PENDING`, no hace nada. Las unidades solo se mueven si la reserva pasó de `ACTIVE` en esa misma operación.
- Nueva columna `transactions.status_message` (migración `AddTransactionStatusMessage`) con la explicación de la pasarela, por ejemplo «Fondos insuficientes», para la pantalla de estado final.
- El pago (B10) finaliza en cuanto la pasarela da un estado final, así que su respuesta refleja lo guardado.
- Los e2e prueban cada estado, la repetición (incluso con un estado distinto) y 5 finalizaciones concurrentes: el stock se mueve una sola vez.

**B12 — Consultar transacción**
- `GET /transactions/:id` devuelve el estado, el desglose y la entrega.
- Si sigue en `PENDING` y tiene id externo, sincroniza con la pasarela y finaliza con B11.
- Si nunca se envió a la pasarela y la reserva venció, libera la reserva y marca la transacción como fallida.
- Una tarea programada (`@nestjs/schedule`) aplica esa misma liberación a todas las reservas vencidas, para que las unidades vuelvan a estar disponibles aunque nadie consulte la transacción.
- Sirve para que el frontend retome el flujo tras recargar.

Implementación:
- `GET /transactions/:id` devuelve la misma forma que `POST /transactions`, más `statusMessage` y `updatedAt`. Una compra final se devuelve tal cual, sin llamar a la pasarela.
- Si está `PENDING` con id externo, lee el estado de la pasarela y lo aplica con `FinalizeTransactionUseCase` (B11). Si la pasarela no responde, devuelve lo guardado y la siguiente consulta lo reintenta.
- Si nunca se pidió el pago y la reserva venció, `ExpireReservationsUseCase` la marca `ERROR` con un mensaje que lo explica, libera las unidades y cancela la entrega. Una compra con `payment_requested_at` nunca se vence, porque el pago pudo crearse.
- `ReservationExpiryJob` (`@nestjs/schedule`) aplica lo mismo cada minuto, a un máximo de 100 compras por ejecución, sin solaparse.
- Limitación: una compra cuyo envío agotó el tiempo queda `PENDING` sin id externo; solo el webhook (B13), que trae la referencia, puede resolverla.

**B13 — Webhook (opcional)**
- `POST /webhooks/payments` valida el checksum del evento con el secreto de eventos.
- Reutiliza B11 y es idempotente ante eventos repetidos.

Implementación:
- El checksum es el SHA-256 de los valores de `signature.properties` (leídos del propio evento, nunca fijos), el `timestamp` y el secreto de eventos. Se compara en tiempo constante, sin distinguir mayúsculas, con `signature.checksum` y con la cabecera `X-Event-Checksum` si llega. Un evento mal formado o con otra firma responde 400 y no cambia nada.
- `transaction.updated` se aplica a la transacción con esa referencia: se guarda el id externo si faltaba, lo que resuelve los pagos cuyo envío agotó el tiempo en B10, y se finaliza con B11.
- Todo evento verificado responde 200, para que la pasarela no reintente, incluso si no cambia nada: otros tipos de evento, referencias ajenas (la cuenta de sandbox puede ser compartida) o un monto distinto del calculado, cuyo estado no se aplica.
- No se usa `@nestjs/webhooks`: verifica firmas HMAC del cuerpo crudo, y la pasarela usa otro esquema.
- Para recibir eventos en el despliegue hay que registrar la URL `/webhooks/payments` en el panel de la pasarela (sandbox).

**B14 — API robusta y segura (OWASP)**
- Swagger en `/docs`, también disponible en el despliegue.
- Validación de todas las peticiones con esquemas de Zod y el `StandardSchemaValidationPipe` global de Nest (montado en B7), rechazando campos desconocidos. Swagger documenta los esquemas de Zod sin configuración extra.
- Filtro de excepciones que traduce los errores de dominio a códigos HTTP (400, 404, 409, 422, 502) sin exponer trazas.
- Helmet, CORS restringido al dominio del front, rate limiting, límite de tamaño del body y logs sin datos sensibles.
- `GET /health` para el balanceador o el servicio de despliegue.

Implementación:
- `configureApp` aplica Helmet, CORS con los métodos y orígenes permitidos, un body de 10 kB como máximo, `trust proxy` (`TRUST_PROXY_HOPS`) y Swagger en `/docs` y `/docs-json`. Swagger documenta las rutas y los esquemas de Zod sin decoradores extra.
- `HttpExceptionFilter` unifica los errores en `{ statusCode, code, message }`, incluidos los 404 de rutas, los JSON mal formados, el 413 y el 429, y nunca devuelve trazas.
- Rate limiting por IP: 100 peticiones por minuto, 10 para crear y pagar compras (mitiga el bloqueo de stock sin autenticación) y sin límite para el webhook y los health checks.
- `GET /health` (liveness, sin base de datos) y `GET /ready` (readiness con ping a PostgreSQL), con `@nestjs/terminus`. Tras `SIGTERM`, `/ready` responde 503 durante 2 s antes de cerrar.
- `main.ts`: logs en JSON en producción, `enableShutdownHooks` y `keepAliveTimeout` de 65 s, más largo que el del balanceador de AWS.
- Se eliminaron `AppController` y `AppService`, ejemplos del generador.
- Verificado con el build de producción: cabeceras, 429 con `Retry-After`, Swagger UI sin errores de CSP y apagado limpio.

### Fase 3

**F3 — Base de UI**
- Diseño mobile-first, con referencia mínima en el iPhone SE 2020 (750 × 1334 px, 375 × 667 en CSS), escalando hasta escritorio.
- Design tokens (colores, espaciado, tipografía) en Tailwind; flexbox y grid.
- Componentes base: Button, Input, Modal, Backdrop, Spinner y Badge.

Implementación:
- Tokens semánticos en `@theme` de Tailwind (`src/styles.css`): colores de marca, texto, superficies, bordes y estados, radios, sombras y animaciones. Todos los pares de texto y fondo superan el contraste AA (4.5:1).
- `AppShell` monta la cabecera, la columna de contenido y el pie con el aviso de sandbox en la ruta raíz. El documento pasa a `lang="es"`.
- Componentes en `src/shared/ui/`, accesibles desde el inicio: campos con etiqueta y errores anunciados, botones con estado de carga que impide el doble envío, `Spinner` anunciado y un `Modal` que atrapa el foco, cierra con Escape, bloquea el scroll y devuelve el foco. En móvil el modal es una hoja inferior.
- Verificado en el navegador a 375 × 667 (sin desbordes horizontales) y en escritorio a 1280 × 800.

**F4 — Pantalla de producto**
- Lista los productos del seed y muestra la imagen, el nombre, la descripción, el precio en COP y las unidades disponibles (`availableStock`).
- Botón «Pagar con tarjeta de crédito» que abre el modal; deshabilitado si no hay unidades disponibles.
- Estados de carga y de error.

Implementación:
- `ProductsScreen` (ruta `/`) carga el catálogo al entrar, siempre fresco porque el stock pudo cambiar. Mientras carga anuncia «Cargando productos» y muestra tarjetas esqueleto; si ya tenía productos, los muestra mientras los refresca. Un fallo muestra un aviso con «Reintentar» y distingue la falta de conexión; un catálogo vacío lo dice.
- `ProductCard`: imagen WebP de 800 × 800 con `loading="lazy"` (4:3 en móvil para que el botón quepa en pantalla, cuadrada desde `sm`), nombre, descripción, precio en COP y `StockBadge` (disponibles, últimas unidades a partir de 3 o agotado). Sin unidades, el botón se deshabilita.
- «Pagar con tarjeta de crédito» despacha `checkoutStarted` con cantidad 1 y lleva el flujo al paso `details`, donde F5 abre el modal.
- Capa HTTP: `apiRequest` y `ApiError` (`src/shared/lib/http.ts`), `fetchProducts` valida la respuesta y el thunk `loadProducts` no lanza una segunda carga mientras otra está en curso. `formatCop` formatea los centavos.
- Verificado en el navegador contra la API real con el seed, a 375 × 667 y 1280 × 800.

**F5 — Modal de tarjeta y entrega**
- Número de tarjeta con validación Luhn, formato por grupos y logo de VISA o Mastercard según el número.
- Fecha de vencimiento (no vencida), CVC, nombre del titular y cuotas.
- Datos del cliente y de la entrega: nombre, email, teléfono, dirección, ciudad y región.
- Errores por campo; el botón de continuar está deshabilitado mientras el formulario no sea válido.

Implementación:
- `CheckoutDetailsModal` se abre con el paso `details` sobre la pantalla de producto, con el producto y la cantidad arriba, y tres secciones: tarjeta, tus datos y entrega.
- Tarjeta (`src/shared/lib/card.ts`): solo VISA (13, 16 o 19 dígitos) y Mastercard (51-55 y 2221-2720, 16 dígitos), con Luhn; el número se agrupa de 4 en 4 y muestra el logo de la marca. Vencimiento `MM/AA` válido hasta el último día del mes y como mucho 20 años adelante, CVC de 3 dígitos, titular con letras (5 a 60 caracteres) y de 1 a 36 cuotas.
- Cliente y entrega (`detailsForm.ts`) con los mismos límites que el backend; el código postal es opcional.
- Los errores aparecen al salir de cada campo, y «Continuar» está deshabilitado hasta que todo es válido. Los campos tienen `autocomplete` e `inputMode` para el autocompletado y el teclado del teléfono.
- Al continuar, el cliente y la entrega pasan al store (y a `localStorage`) y el flujo va a `summary`; los datos de la tarjeta nunca salen del estado local del formulario. Al recargar, el modal se reabre con el cliente y la entrega, pero la tarjeta vacía. Un checkout restaurado cuyo producto ya no existe se cierra.
- La tokenización (F6) se hace al continuar.
- Verificado en el navegador a 375 × 667 y 1280 × 800 con la tarjeta pública de prueba de VISA.

**F6 — Tokenización**
- Se obtienen los tokens de aceptación del comercio y se muestran los enlaces a sus términos para que el usuario los acepte.
- La tarjeta se tokeniza directamente contra la pasarela con la llave pública.
- El token, la marca y los últimos 4 dígitos (para mostrarlos en el resumen) solo existen en memoria; el formulario se limpia al tokenizar.

Implementación:
- Los contratos se piden al backend con `GET /payment-terms`. El backend los obtiene de la pasarela (`GET /merchants/info`, con el puerto `PaymentGatewayPort` de B8), porque la pasarela no permite esa llamada desde el navegador: su respuesta a la consulta previa de CORS no trae cabeceras. El backend devuelve solo el token y el enlace de cada contrato; si la pasarela falla, responde 502.
- La llave RSA con la que se cifra la tarjeta también viene del backend (`GET /card-encryption-key`, que la pide a `GET /tokens/keys/tokenization`): la respuesta de la pasarela no trae cabeceras CORS. Es una llave pública, así que exponerla no tiene riesgo.
- La tarjeta se cifra en el navegador como JWE (`RSA-OAEP-256` + `A256GCM`, con WebCrypto y sin librerías, en `#/shared/lib/jwe`) y se envía directa a la pasarela, a `POST /tokens/cards`, que sí permite CORS (`features/card/paymentGatewayApi.ts`, solo con la llave pública). Es lo que recomienda la documentación de la pasarela. La tarjeta nunca pasa por el backend. El número nunca viaja en claro, ni siquiera dentro de HTTPS.
- Los contratos (política de uso y tratamiento de datos personales) se cargan al abrir el modal (`paymentTermsApi.ts`), en un slice en memoria (`paymentTerms`), con estado de carga y error con «Reintentar». Cada uno tiene su casilla con el enlace a su documento, que abre en otra pestaña. «Continuar» exige aceptar los dos.
- Al continuar, `submitDetails` tokeniza la tarjeta y guarda en `card` el token, la marca, los últimos 4 dígitos, las cuotas y los dos tokens de aceptación. Solo entonces pasa el cliente y la entrega al store y va a `summary`. Los datos de la tarjeta son un argumento del thunk y no entran al store. Al cerrarse el modal, el formulario desaparece con ellos.
- Mientras se verifica, el botón muestra «Verificando tarjeta…» y el modal no se puede cerrar. Si la pasarela rechaza la tarjeta, no responde o no hay red, aparece el mensaje y el formulario conserva lo escrito.
- Las respuestas de la pasarela se validan (tokens no vacíos, enlaces `https://`, últimos 4 dígitos). Nada de esto se registra en logs.
- Verificado en el navegador a 375 × 667 contra una pasarela simulada en la página, que descifró el JWE con su llave privada. `localStorage` solo guarda el cliente y la entrega. Falta probarlo contra el sandbox real, que necesita la llave pública en `apps/frontend/.env`.

**F7 — Resumen en backdrop**
- Muestra el monto del producto, la tarifa base, la tarifa de envío y el total, siguiendo el patrón backdrop de Material.
- Permite volver atrás para editar o pagar.

Implementación:
- Los montos vienen del servidor con `POST /transactions/quote` (`productId`, `quantity`), que calcula el desglose sin crear ni reservar nada. Usa la misma función que la compra (`purchaseAmounts`, en el dominio de transacciones), así que el resumen y el cobro no pueden diferir en el cálculo. Responde 409 `INSUFFICIENT_STOCK` si ya no hay unidades suficientes y 404 si el producto no existe. La transacción, con su reserva, se crea al pagar (F8).
- `CheckoutSummary` es la capa frontal de un backdrop sobre la página de productos atenuada: una hoja inferior en móvil y una tarjeta centrada en escritorio. Muestra el producto y la cantidad; el desglose (producto, tarifa base, envío y total); la tarjeta, solo con la marca, los últimos 4 dígitos y las cuotas; y la entrega.
- La cotización vive en un slice en memoria (`quote`) y se vuelve a pedir si cambia el producto o la cantidad. Mientras carga se anuncia «Calculando el total». Si falla, se ofrece «Reintentar», o «Volver a los productos» si ya no hay stock.
- «Pagar {total}» se habilita cuando llega la cotización; el pago se conecta en F8. «Editar datos» vuelve al formulario con el cliente y la entrega, y la tarjeta se escribe de nuevo. La X cierra el checkout.
- Al recargar en el resumen, el token de la tarjeta ya no existe (solo vive en memoria), así que el flujo vuelve al formulario con el cliente y la entrega. Un resumen restaurado cuyo producto ya no existe se cierra.
- Verificado en el navegador a 375 × 667 con el backend real y el sandbox para los términos y la llave de cifrado; solo la tokenización estaba simulada.

**F8 — Integración del pago**
- Al pulsar pagar: crea o actualiza el cliente (B7), crea la transacción (B9) y lanza el pago (B10).
- Si el estado sigue en `PENDING`, consulta B12 hasta obtener un estado final.
- Bloquea el botón para evitar dobles envíos y muestra el estado de procesamiento.

Implementación:
- El thunk `payPurchase` (`features/transaction/paymentThunks.ts`) guarda el cliente (`POST /customers`), crea la transacción `PENDING`, que reserva las unidades (`POST /transactions`), y paga una sola vez con el token (`POST /transactions/:id/payment`). Las llamadas están en `transactionApi.ts`, que valida cada respuesta y traduce `productAmountInCents` a `productInCents`.
- Tras enviar el pago, la transacción persistida queda marcada con `paymentSent` y el token de la tarjeta y los de aceptación se borran de memoria (`cardTokenSpent`). Se conservan la marca, los últimos 4 dígitos y las cuotas para el resumen. Una transacción con `paymentSent` nunca se vuelve a pagar: solo se consulta su estado.
- Si el estado sigue en `PENDING`, se consulta `GET /transactions/:id` cada 3 s, hasta 20 veces. Una lectura fallida se reintenta en la siguiente. Con un estado final se guarda junto a su `statusMessage` y se pasa al paso `result` (F9). Si se agotan los intentos, el resumen avisa de que el pago sigue en proceso y ofrece «Consultar de nuevo», nunca «Pagar».
- Errores. Antes de pagar (sin stock, sin red u otro fallo) no se ha cobrado nada, así que se puede reintentar con la misma tarjeta. Si la pasarela rechaza el token (`PAYMENT_GATEWAY_REJECTED`), se vuelve al formulario con el aviso para escribir la tarjeta de nuevo. La transacción sin pagar se descarta en el frontend, y su reserva vence sola en el backend. Con `RESERVATION_EXPIRED` se puede pagar de nuevo. Cuando el pago pudo llegar a la pasarela (sin red, timeout, respuesta inválida, 5xx o `TRANSACTION_ALREADY_PROCESSED`), se consulta su estado en lugar de repetirlo.
- Mientras se procesa, el botón muestra «Procesando pago…». Además desaparece «Editar datos» y el modal no se puede cerrar. El progreso (`payment`) vive en memoria.
- Al recargar con un pago enviado y aún `PENDING`, `ProductsScreen` mantiene el resumen bloqueado y retoma la consulta (`resumePayment`) en vez de pedir la tarjeta. `STORAGE_VERSION` pasó a 2 por los campos nuevos de la transacción (`statusMessage`, `paymentSent`).
- Verificado en el navegador a 375 × 667 contra el backend local y el sandbox real, con la tarjeta de prueba: cotización, tokenización, cliente, transacción y pago. La pasarela respondió 422 por la firma de integridad, porque el `.env` local tiene un secreto de relleno. El frontend mostró el aviso y volvió al formulario sin cobrar. Falta repetir la prueba con el secreto de integridad real para ver un `APPROVED` o un `DECLINED`.

**F9 — Resultado**
- Pantalla de aprobado o rechazado con el número de transacción, la referencia y el monto.
- Botón para volver al producto, que recarga el stock actualizado y limpia el estado del checkout.

Implementación:
- `PaymentResult` (`features/transaction/PaymentResult.tsx`) se abre sobre la página de productos con el paso `result`, como capa frontal del mismo backdrop. Muestra un icono, la etiqueta del estado (aprobado, rechazado, error, anulado o en proceso), un mensaje para el cliente y, si no fue aprobado, el motivo que dio la pasarela (`statusMessage`).
- Muestra el total, la referencia y el número de transacción, todos del backend. Además muestra el producto y la cantidad si el producto sigue en el catálogo, la tarjeta (marca y últimos 4 dígitos) mientras siga en memoria, y la dirección de entrega si el pago fue aprobado. Tras recargar, la tarjeta ya no aparece.
- «Volver a los productos», la X y Escape lanzan `finishPurchase`, que hace `checkoutReset` (limpia el checkout, la tarjeta, la transacción, el progreso del pago y la cotización) y vuelve a pedir el catálogo, así que la pantalla 5 muestra el stock tras la compra.
- El resultado está persistido: sobrevive a una recarga. Si se restaura el paso `result` sin su transacción, se vuelve al catálogo.
- `Button` acepta `ref`, para enfocar «Volver a los productos» al abrir.
- Verificado en el navegador a 375 × 667 contra el backend local y el sandbox real con la tarjeta de prueba: pago `APPROVED`, el resultado se mantuvo tras recargar, y al volver el catálogo mostró el stock reducido en una unidad, igual que `stock - reservedStock` en la base de datos.

**F10 — Resiliencia**
- Al recargar se restaura el paso actual.
- Si hay una transacción `PENDING`, se reanuda la consulta de estado en lugar de cobrar de nuevo.
- Como la tarjeta no se persiste, si se recarga antes de pagar el usuario vuelve a la pantalla 2 con los datos del cliente y de la entrega ya rellenados, y solo vuelve a introducir la tarjeta.

Implementación:
- Lo que ya cubrían F2, F7, F8 y F9: el paso, el cliente, la entrega y la transacción se restauran desde `localStorage`. En el resumen sin token se vuelve al formulario relleno (solo falta la tarjeta). Un pago enviado y `PENDING` se sigue consultando, y el resultado se mantiene.
- **Recargar mientras se paga.** La transacción se marca con `paymentSent` **antes** de enviar el pago, no al recibir la respuesta. Antes, una recarga en ese intervalo devolvía al formulario, y el siguiente «Pagar» abría otra transacción: si el primer pago había llegado a la pasarela, se cobraba dos veces. Ahora se retoma la consulta de esa transacción.
- **Un pago que nunca salió.** `GET /transactions/:id` devuelve `paymentSent` (en el backend, `wasSentToGateway`: tiene id externo o `payment_requested_at`). Si la consulta dice `PENDING` y `paymentSent: false`, no se cobró nada: la transacción vuelve a poder pagarse y el formulario lo avisa («Tu pago no llegó a enviarse…»). Si la API no envía el campo, el pago cuenta como enviado.
- **Reutilizar la compra sin pagar.** La transacción guarda `purchaseKey` (producto, cantidad, cliente y entrega, con `purchaseKeyOf`). Una compra `PENDING` sin pagar se paga de nuevo con la nueva tarjeta si la clave coincide, sin abrir otra, así las unidades no se reservan dos veces (con el último ejemplar, la segunda compra habría fallado por falta de stock). Pasa tras una recarga, tras «Tu pago no llegó a enviarse», tras una tarjeta rechazada por la pasarela (el backend libera la marca con un 4xx) o tras una petición rechazada. Si cambió algo de lo comprado, se abre otra y la anterior vence sola a los `RESERVATION_TTL_MINUTES`. Con `RESERVATION_EXPIRED` o `TRANSACTION_NOT_FOUND` se descarta.
- **Contratos de un solo uso.** Los tokens de aceptación de la pasarela sirven para un solo pago. El frontend pedía los contratos una vez por sesión, así que la segunda compra sin recargar fallaba con `422 INPUT_VALIDATION_ERROR (acceptance_token)` (502 `PAYMENT_GATEWAY_REJECTED` en la API). Ahora `paymentTerms` se vacía cuando un pago usa el token (`cardTokenSpent`) y al terminar el flujo, y el formulario pide contratos nuevos.
- `STORAGE_VERSION` pasa a 3 por el campo nuevo de la transacción.
- Verificado en el navegador a 375 × 667 contra el backend local y el sandbox real con la tarjeta de prueba:
  - Recarga en el resumen: el formulario volvió con el cliente y la entrega, y sin tarjeta.
  - Recarga 0,9 s después de pulsar «Pagar»: el resumen volvió bloqueado en «Procesando pago…» y terminó en «Pago aprobado», con una sola transacción en la base de datos.
  - Dos compras seguidas sin recargar: la primera con la tarjeta de aprobación y la segunda con la de rechazo. Terminaron en `APPROVED` y `DECLINED`; la rechazada mostró el motivo del sandbox y liberó su reserva, sin errores de validación en la pasarela.
  - Compra abierta y guardada como enviada sin haberse pagado: volvió al formulario con el aviso, y al pagar se cobró esa misma transacción sin crear otra. El stock bajó una unidad por compra y no quedaron reservas colgadas.

**F11 — Pulido**
- Probado en Chrome, Safari y Firefox, en móvil y en escritorio.
- Imágenes en WebP o AVIF con `loading="lazy"`, dimensiones fijas y sin desbordes en ninguna pantalla.
- Accesibilidad: etiquetas, foco gestionado dentro del modal y contraste suficiente.

Implementación:
- **Revisión en Chromium** a 320, 375, 768 y 1280 px de ancho, en las cuatro pantallas (catálogo, formulario, resumen y resultado), con datos largos (nombre de 50 caracteres, email de 47, dirección de 55). Un script en la página buscó elementos fuera de la pantalla, campos sin etiqueta, botones y enlaces sin nombre, imágenes sin `alt`, objetivos táctiles de menos de 24 px y el orden de los títulos. Además se comprobaron la trampa de foco (Tab y Shift+Tab), `aria-modal`, el título enlazado, el bloqueo del scroll y la vuelta del foco al cerrar.
- **Contraste:** todos los pares de texto y fondo de los tokens cumplen AA (4.5:1). El más justo es `warning` sobre `warning-soft` (4.51). El único por debajo, `subtle` sobre `line` (3.86), solo se usa en estados deshabilitados, que la norma exime.
- **Corregido:**
  - El modal se monta en un portal, hermano de `#app`, pero la página de fondo seguía accesible. Ahora `Modal` marca `inert` a los demás hijos de `body` mientras está abierto y lo quita al cerrar; lo que ya era `inert` se queda así. `aria-modal` no basta en todos los lectores (VoiceOver en Safari puede leer el fondo).
  - Un email largo quedaba cortado en el resumen a 320 px. La entrega del resumen y los valores del resultado usan `wrap-anywhere`: el texto se parte solo cuando no cabe. Antes el resultado usaba `break-all`, que partía cualquier palabra.
  - El nombre del producto en el formulario y en el resumen ocupa hasta dos líneas (`line-clamp-2`) en vez de cortarse con «…».
  - Las miniaturas del formulario y del resumen llevan `loading="lazy"` y `decoding="async"`, como las del catálogo.
  - La imagen de la primera tarjeta es la más grande de la pantalla al cargar (LCP): usa `loading="eager"` y `fetchpriority="high"`, y el resto sigue en `lazy`. Pedirla en diferido retrasaba el primer pintado.
  - Se añadió el favicon (`public/favicon.svg`); antes `/favicon.ico` devolvía la página.
- **Ya cumplía:** imágenes WebP de 800 × 800 (de 7 a 12 KB) con `width` y `height`; campos con etiqueta y texto de 16 px; casillas con un área táctil de 280 × 52 px; botones de 44 y 48 px; `lang="es"`; y hojas inferiores con `max-h-[92dvh]` y el margen inferior seguro de iOS.

### Fase 4

**B15 / F12 — Cobertura**
- Los tests se escriben dentro de cada tarea; estas tareas cierran los huecos que queden.
- Cobertura por encima del 80 % en sentencias, ramas, funciones y líneas.
- Captura o tabla de resultados para el README.

Implementación B15:
- El backend ya estaba por encima del umbral, porque cada tarea incluyó sus tests: 99,35 % de sentencias, 100 % de ramas, 100 % de funciones y 99,31 % de líneas, con 418 tests unitarios y 97 e2e.
- Las únicas líneas sin cubrir son los tokens de inyección de los puertos, que solo usan los módulos de Nest. No se excluyen ni se cubren con tests artificiales: su peso en el total es mínimo y los e2e los recorren.
- El umbral del 80 % en las cuatro métricas ya estaba en `jest.config.ts` y en el CI (I2).
- La tabla de resultados está en la sección «Tests y cobertura» de `apps/backend/README.md`.

Implementación F12:
- El frontend también estaba por encima del umbral: 99,51 % de sentencias, 97,9 % de ramas, 99,15 % de funciones y 99,73 % de líneas, con 336 tests en 42 archivos.
- Lo que queda sin cubrir son ramas de entorno (devtools solo en desarrollo, navegadores sin almacenamiento) y el reintento manual de un pago estancado desde `ProductsScreen`. El botón ya está probado en `CheckoutSummary`; probarlo en la pantalla exigiría simular las 20 consultas de 3 s, y no aporta.
- El umbral del 80 % ya estaba en `jest.config.js` y en el CI (I2).
- La tabla de resultados está en la sección «Tests y cobertura» de `apps/frontend/README.md`.

### Fase 5

**I3 — Docker:** Dockerfile multi-stage del backend, con usuario no root y una imagen final pequeña.

Implementación:
- `apps/backend/Dockerfile`, construido desde la raíz por el workspace de pnpm. La etapa `build` instala con el lockfile congelado y una caché de BuildKit para el store de pnpm, compila y saca las dependencias de producción con `pnpm deploy --prod --legacy`. La etapa final, sobre `node:24-alpine`, copia solo `dist/`, `node_modules` y `package.json`, y quita npm, npx y corepack.
- La imagen pesa unos 82 MB comprimida y corre como `node` (uid 1000).
- `.dockerignore` en la raíz como lista blanca: solo entran los manifiestos del workspace y el código del backend, sin tests ni `.env`.
- `NODE_ENV=production` y `PORT=3000` por defecto; lo demás llega por el entorno. `HEALTHCHECK` contra `/health` con el `wget` de Alpine.
- Las migraciones y el seed corren con la misma imagen como comandos aparte (`typeorm` y `run-seeds.js` desde `dist/`); la app nunca migra al arrancar.
- Verificado en local contra PostgreSQL: migraciones, seed, `/health`, `/ready`, `/products`, `/docs`, healthcheck `healthy`, logs JSON sin secretos y `SIGTERM` con salida 0 en unos 2 s.
- El workflow del backend tiene un job `image` que construye la imagen en cada PR y comprueba que no corre como root.
- Para I4: RDS exige TLS por defecto, así que la conexión necesitará SSL. Se resolverá al configurar la base de datos en AWS.

**I4 — Base de datos en AWS:** RDS PostgreSQL (free tier), con las migraciones y el seed ejecutados.

Implementación:
- Infraestructura como código con **Terraform** en `infra/`, con los proveedores fijados en `.terraform.lock.hcl` (macOS y Linux). El estado es local y está fuera del repo, porque contiene la contraseña de la base de datos.
- **Red:** una VPC con dos subredes públicas y dos privadas en dos zonas. No hay NAT gateway: las tareas de la API (I5) irán en las subredes públicas con IP pública, y su grupo de seguridad solo aceptará tráfico del balanceador. El grupo de seguridad por defecto queda vacío.
- **RDS:**
  - PostgreSQL 17 en `db.t4g.micro`, con 20 GiB gp3 cifrados, en las subredes privadas y sin acceso público.
  - Solo acepta conexiones del grupo de seguridad de la API.
  - `rds.force_ssl=1` en su grupo de parámetros.
  - Sin protección contra borrado ni snapshot final, porque es un despliegue de un día (configurable).
- **TLS verificado:**
  - La imagen del backend incluye las CA de Amazon RDS, y `DATABASE_URL` usa `sslmode=verify-full` con `sslrootcert`. `pg` lo aplica sin cambios de código.
  - Se comprobó que con esa URL `pg` carga la CA y rechaza un servidor sin TLS.
- **Secretos:**
  - Van como `SecureString` en SSM bajo `/payments-app/demo/`. Terraform genera la contraseña y construye `DATABASE_URL`.
  - Los cinco parámetros de la pasarela se crean con un valor vacío e `ignore_changes`. Sus valores se cargan con `infra/scripts/set-gateway-parameters.sh`, que los pide sin mostrarlos, así que nunca pasan por Terraform ni por su estado.
- **Migraciones y seed:** se ejecutan en I5 como tarea única de ECS dentro de la VPC, con la misma imagen, porque RDS no es accesible desde internet.
- **CI:** el workflow `infra.yml` comprueba `terraform fmt` y `validate` en cada PR que toque `infra/`, sin credenciales de AWS.

**I5 — API en AWS:** ECS Fargate, App Runner o Lambda, con HTTPS, secretos en SSM Parameter Store o Secrets Manager y la URL pública de Swagger.

Implementación:
- **ECR:** repositorio `payments-app/backend` con etiquetas inmutables, análisis al subir y una política que guarda las últimas 10 imágenes. El script construye con `--provenance=false --sbom=false`: con el almacén de containerd de Docker Desktop, la atestación se subía como parte de un índice, tomaba la etiqueta primero y ECR rechazaba la imagen real (400, porque la etiqueta ya existía). Si una etiqueta no apunta a una imagen ejecutable, el script se detiene e indica cómo borrarla. `infra/scripts/push-api-image.sh` construye la imagen para ARM64, la etiqueta con el commit y escribe la etiqueta en `api-image.auto.tfvars`. Sin imagen publicada, Terraform se detiene con un mensaje que lo explica.
- **ECS Fargate:**
  - Una tarea ARM64 de 0,25 vCPU y 512 MiB en las subredes públicas, con IP pública y sin NAT. Su grupo de seguridad solo admite al balanceador.
  - Sistema de archivos de solo lectura, usuario `node`, sin rol de tarea, y `circuit breaker` con rollback.
  - Logs en CloudWatch durante 7 días.
- **Secretos:** `DATABASE_URL` y las cinco variables de la pasarela llegan desde SSM como `secrets` de la definición de tarea. El rol de ejecución solo puede leer esos seis parámetros. El resto de la configuración va como variables de entorno.
- **ALB:** solo es alcanzable desde CloudFront. Su grupo de seguridad usa la lista `origin-facing` de CloudFront, y el listener responde 403 salvo que la petición traiga la cabecera secreta `X-Origin-Verify` que añade la distribución. Enruta según `/ready`, y su `idle_timeout` (60 s) queda por debajo del keep-alive de la API (65 s).
- **CloudFront:** da HTTPS con el certificado de `*.cloudfront.net`, sin caché. Es `https-only`, para que un `POST` nunca se redirija, y reenvía cabeceras, query y cookies salvo `Host`. `TRUST_PROXY_HOPS=2` deja que el rate limit cuente la IP real del cliente. De CloudFront al ALB el tráfico va por HTTP, porque no hay dominio propio para emitir un certificado.
- **Migraciones y seed:** `infra/scripts/run-api-task.sh migrate|seed` ejecuta una tarea única con la misma imagen, configuración y red que la API, espera a que termine y muestra sus logs. Esto cierra lo que quedó pendiente de I4.
- **Salidas:** `api_url`, `api_docs_url` (Swagger) y `api_webhook_url`, que se configura en el panel de sandbox de la pasarela.
- **Verificado:**
  - `terraform validate` y un `plan` de solo lectura contra la cuenta: 19 recursos nuevos, ninguno cambiado ni destruido. Se corrigió una diferencia perpetua de `rds.force_ssl`, un parámetro estático que AWS guarda como `pending-reboot`.
  - En local, con `--read-only`: la API responde `/ready` y `/products`, y el CLI de migraciones funciona.

**I6 — Frontend en AWS:** S3 y CloudFront con HTTPS y cabeceras de seguridad (CSP, HSTS, X-Content-Type-Options, Referrer-Policy), comprobadas con Mozilla Observatory.

Implementación:
- **S3:** bucket privado `payments-app-frontend-<cuenta>`, con `BucketOwnerEnforced`, Block Public Access y cifrado AES256. Su política solo deja leer a la distribución del frontend (Origin Access Control con SigV4) y rechaza las peticiones sin TLS.
- **CloudFront:**
  - `redirect-to-https`, HTTP/2 y HTTP/3, compresión y la política gestionada `CachingOptimized`.
  - Las respuestas 403 y 404 de S3 sirven `index.html` con 200, para las rutas del cliente.
- **Cabeceras** (`response headers policy`):
  - CSP: `default-src 'self'`, sin `unsafe-inline`; `connect-src` solo a la propia app, la API y el origen de la pasarela para la tokenización; `object-src 'none'`, `frame-ancestors 'none'`, `base-uri` y `form-action` en `'self'`, y `upgrade-insecure-requests`.
  - HSTS de 2 años con subdominios, `nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: strict-origin-when-cross-origin`.
  - `Permissions-Policy` sin cámara, micrófono, ubicación, pagos ni USB, `Cross-Origin-Opener-Policy` y `Cross-Origin-Resource-Policy` en `same-origin`.
- El origen de la pasarela para la CSP se lee del parámetro `PAYMENT_API_URL` de SSM, para no escribir su nombre en el repositorio.
- **CORS de la API:** `CORS_ORIGINS` es la URL del frontend desplegado, más los orígenes extra de `api_cors_origins`, que ahora está vacío por defecto.
- **Despliegue:** `infra/scripts/deploy-frontend.sh`
  - Construye con `VITE_API_URL` apuntando a la API desplegada, y con la URL y la llave pública de la pasarela leídas de SSM, que son públicas.
  - Sube `assets/` con `immutable` por un año y el resto con `max-age=0, must-revalidate`.
  - Invalida en CloudFront los archivos sin hash.
- **Verificado antes de desplegar:**
  - `terraform validate` y un `plan` de solo lectura: 9 recursos nuevos y una revisión nueva de la tarea de la API, por `CORS_ORIGINS`.
  - En Chrome, el frontend construido contra la API desplegada y servido con la misma CSP completó catálogo, formulario, tokenización con la tarjeta de prueba de sandbox y cotización, sin ninguna violación de CSP en la consola.

**I7 — README final:** arquitectura, modelo de datos, URL pública de Swagger y colección de Postman en `docs/`, resultados de cobertura de ambas apps, URLs desplegadas, decisiones técnicas y uso de IA.

Implementación:
- **README de la raíz** reescrito con:
  - URLs desplegadas (app, API y Swagger), tarjetas de prueba y flujo.
  - Diagrama de arquitectura en AWS (Mermaid) y resumen de la arquitectura hexagonal con ROP y del frontend.
  - Modelo de datos y tabla de la API.
  - Cobertura de ambas apps, seguridad alineada con OWASP, decisiones técnicas, uso de IA, puesta en marcha local y despliegue.
- El **modelo de datos** pasa al README de la raíz, que es donde lo pide la prueba, con las columnas que faltaban: `status_message` y `payment_requested_at`. El README del backend enlaza a él.
- **Colección de Postman** en `docs/postman_collection.json` (v2.1) con 20 peticiones en cinco carpetas, en orden de uso.
  - Sus scripts guardan en variables los ids y los tokens de los términos de pago.
  - Incluye casos de error: id inválido, producto inexistente, stock insuficiente, campos desconocidos y webhook sin firma.
  - `baseUrl` apunta a la API desplegada.
  - Las peticiones que no crean datos se ejecutaron contra la API desplegada y respondieron lo esperado.
- Se quitó del README del frontend una nota obsoleta de las primeras tareas.

---

## Trazabilidad de requisitos

### Proceso de negocio

| Requisito | Tareas |
|---|---|
| Página de producto con descripción, precio y unidades en stock | B6, F4 |
| Botón «Pagar con tarjeta de crédito» que abre un modal | F4, F5 |
| Validación de la tarjeta (estructura real, datos falsos) y logos VISA/Mastercard | F5 |
| Datos de entrega | F5, B7 |
| Resumen con monto del producto, tarifa base y tarifa de envío, en un backdrop | B2, B9, F7 |
| Crear la transacción en `PENDING` y obtener su número | B9, F8 |
| Llamar a la pasarela para completar el pago | B8, B10, F6 |
| Actualizar la transacción con el resultado | B11, B12, B13 |
| Asignar el producto a entregar al cliente | B11 |
| Reservar stock al crear la transacción | B9, B12 |
| Actualizar el stock (solo con pago aprobado) | B11 |
| Mostrar el resultado y volver al producto con el stock actualizado | F9 |

### Responsabilidades

| Requisito | Tareas |
|---|---|
| Diseño de la API y arquitectura de información (esquema de BD, carpetas) | B3, B5 |
| Colección de Postman o URL pública de Swagger en el README | B14, I5, I7 |
| Validaciones por endpoint pensadas para casos reales | B6, B7, B9, B10, B14 |
| Manejo seguro de datos sensibles | F2, F6, B8, B14 |
| API con stock, transacciones, clientes y entregas, con distintos tipos de petición (GET, POST, PATCH) | B6, B7, B9, B10, B12 |
| Recuperar el progreso del cliente al recargar | F2, F10, B12 |
| Flujo de 5 pantallas | F4, F5, F7, F9 |

### Desarrollo

| Requisito | Tareas |
|---|---|
| SPA en React, mobile-first, mínimo iPhone SE, responsive | F3, F11 |
| Redux obligatorio siguiendo Flux; datos de la transacción guardados de forma segura | F2 |
| Flexbox o grid | F3 |
| NestJS, sin lógica de negocio en los controllers, hexagonal con Ports & Adapters | B3, B8 |
| ROP en los casos de uso | B3, B9, B10, B11 |
| PostgreSQL, ORM y modelo de datos en el README | B4, B5, I7 |
| Base de datos con productos de prueba, sin endpoint para crearlos | B5, B6 |
| Tests unitarios con Jest y más del 80 % de cobertura en front y back, con resultados en el README | B1, F1, I2, B15, F12, I7 |
| Despliegue en la nube (AWS) | I3, I4, I5, I6 |
| Uso exclusivo del entorno sandbox | B2, B8, F1 |

### Consideraciones y entregables

| Requisito | Tareas |
|---|---|
| Ramas y PRs por feature, commits frecuentes | Convenciones de este documento |
| Repo público sin el nombre de la pasarela; secretos fuera del repo | I1, B2, F1, definición de hecho |
| Uso de IA como asistente de código, y documentado | I8, I7 |
| Enlace al repo con README y enlace a la app desplegada | I7 |

### Rúbrica

| Criterio | Puntos | Tareas |
|---|---|---|
| README completo | 5 | I7 |
| Imágenes rápidas, sin desbordes de UI | 5 | B5, F11 |
| Flujo de checkout completo | 20 | F4–F10, B9–B12 |
| API funcionando correctamente | 20 | B6–B14 |
| Cobertura por encima del 80 % en front y back | 30 | B1, F1, I2, B15, F12 |
| App y API desplegadas | 20 | I3–I6 |
| Extra: OWASP, HTTPS y cabeceras de seguridad | +5 | B14, I5, I6 |
| Extra: responsive y multinavegador | +5 | F3, F11 |
| Extra: CSS | +10 | F3, F11 |
| Extra: código limpio | +10 | Definición de hecho, I2 |
| Extra: hexagonal con Ports & Adapters | +10 | B3, B8 |
| Extra: ROP | +10 | B3, B9–B11 |

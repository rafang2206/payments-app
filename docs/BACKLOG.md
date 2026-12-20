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

---

## Tablero

### Fase 0 — Preparación de la base

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| I1 | Limpiar el repo, completar el README raíz y añadir el workspace de pnpm | — | ⬜ Pendiente |
| B1 | Cambiar Vitest por Jest con un umbral de cobertura del 80 % | — | ⬜ Pendiente |
| B2 | Configuración de entorno validada y `.env.example` | B1 | ⬜ Pendiente |
| F1 | Jest y React Testing Library con un umbral de cobertura del 80 % | — | ⬜ Pendiente |
| F2 | Store de Redux Toolkit con persistencia en localStorage | F1 | ⬜ Pendiente |

### Fase 1 — Núcleo del backend

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| B3 | Estructura hexagonal (dominio, aplicación, infraestructura) y tipo `Result` para ROP | B1 | ⬜ Pendiente |
| B4 | PostgreSQL, ORM, migraciones y `docker-compose` local | B2 | ⬜ Pendiente |
| B5 | Entidades Product, Customer, Transaction y Delivery, y seed de productos | B3, B4 | ⬜ Pendiente |
| B6 | Endpoints `GET /products` y `GET /products/:id` | B5 | ⬜ Pendiente |
| B7 | Adaptador de la pasarela de pagos | B3 | ⬜ Pendiente |

### Fase 2 — Flujo de pago en el backend

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| B8 | Caso de uso: crear la transacción en `PENDING` | B5 | ⬜ Pendiente |
| B9 | Caso de uso: procesar el pago con la pasarela | B7, B8 | ⬜ Pendiente |
| B10 | Caso de uso: finalizar la transacción (estado, stock y entrega) | B9 | ⬜ Pendiente |
| B11 | `GET /transactions/:id` para consulta y recuperación | B8 | ⬜ Pendiente |
| B12 | Webhook de eventos de la pasarela con validación de firma (opcional) | B10 | ⬜ Pendiente |
| B13 | Swagger, validación global, filtro de errores y seguridad | B6 | ⬜ Pendiente |

### Fase 3 — Frontend del checkout

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| F3 | Layout mobile-first, design tokens y componentes base | F1 | ⬜ Pendiente |
| F4 | Pantalla 1: producto con stock, precio y descripción | F2, F3, B6 | ⬜ Pendiente |
| F5 | Pantalla 2: modal de tarjeta y entrega con validaciones | F3 | ⬜ Pendiente |
| F6 | Tokenización de la tarjeta en el cliente y token de aceptación | F5, B7 | ⬜ Pendiente |
| F7 | Pantalla 3: resumen en backdrop | F5 | ⬜ Pendiente |
| F8 | Integración del pago: crear transacción y consultar estado | F6, F7, B9 | ⬜ Pendiente |
| F9 | Pantalla 4: estado final y vuelta a la pantalla 5 (producto actualizado) | F8 | ⬜ Pendiente |
| F10 | Resiliencia: recuperar el paso y la transacción tras recargar | F2, F8 | ⬜ Pendiente |
| F11 | Pulido responsive, accesibilidad, navegadores e imágenes | F9 | ⬜ Pendiente |

### Fase 4 — Calidad

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| B14 | Cobertura de tests unitarios del backend por encima del 80 % | B13 | ⬜ Pendiente |
| F12 | Cobertura de tests unitarios del frontend por encima del 80 % | F11 | ⬜ Pendiente |
| I2 | CI con GitHub Actions: lint, tests y cobertura en cada PR | B14, F12 | ⬜ Pendiente |

### Fase 5 — Despliegue y entrega

| ID | Tarea | Depende de | Estado |
|---|---|---|---|
| I3 | Dockerfile del backend | B13 | ⬜ Pendiente |
| I4 | Base de datos en AWS (RDS PostgreSQL) con migraciones y seed | I3 | ⬜ Pendiente |
| I5 | Despliegue de la API en AWS con HTTPS | I3, I4 | ⬜ Pendiente |
| I6 | Despliegue del frontend en S3 y CloudFront con cabeceras de seguridad | F11, I5 | ⬜ Pendiente |
| I7 | README final: arquitectura, modelo de datos, Swagger o Postman, cobertura y enlaces | I5, I6 | ⬜ Pendiente |

---

## Detalle y criterios de aceptación

### Fase 0

**I1 — Preparar el repo**
- Workspace de pnpm en la raíz, con scripts para ejecutar `test` y `lint` en ambas apps.
- Las skills de agente quedan en un solo sitio (`.claude/`), sin duplicar en `.agents/`.
- El README raíz describe el proyecto, la estructura y cómo arrancarlo.
- Revisión: el nombre de la pasarela no aparece en ningún archivo del repo.

**B1 — Jest en el backend**
- Se quitan Vitest y su configuración; se instalan `jest`, `ts-jest` y `@types/jest`.
- `pnpm test`, `pnpm test:cov` y `pnpm test:e2e` funcionan.
- `coverageThreshold` global del 80 %, excluyendo `main.ts`, módulos, migraciones y seeds.

**B2 — Configuración de entorno**
- `@nestjs/config` con un esquema de validación: la app no arranca si falta una variable.
- Variables: `DATABASE_URL`, `PAYMENT_API_URL`, `PAYMENT_PUBLIC_KEY`, `PAYMENT_PRIVATE_KEY`, `PAYMENT_INTEGRITY_SECRET`, `PAYMENT_EVENTS_SECRET`, `BASE_FEE`, `DELIVERY_FEE`, `CORS_ORIGIN`.
- `.env.example` sin valores reales.

**F1 — Tests en el frontend**
- Jest con `jsdom`, `@testing-library/react`, `@testing-library/user-event` y `jest-dom`.
- `pnpm test` y `pnpm test:cov` con umbral del 80 %.

**F2 — Store de Redux**
- Redux Toolkit con *slices* `product`, `checkout` (paso actual, entrega, datos de tarjeta no sensibles) y `transaction`.
- Persistencia en localStorage con lista blanca: nunca se guardan el número de tarjeta ni el CVC.
- Tests de los reducers y de la persistencia.

### Fase 1

**B3 — Arquitectura hexagonal y ROP**
- Carpetas: `domain/` (entidades, value objects, puertos), `application/` (casos de uso), `infrastructure/` (controllers, repositorios del ORM, adaptadores HTTP).
- Tipo `Result<T, E>` con `ok`, `fail`, `map`, `flatMap` y `match`, con tests.
- Los controllers solo traducen HTTP ↔ caso de uso y no contienen lógica de negocio.

**B4 — Base de datos**
- `docker-compose.yml` con PostgreSQL local.
- ORM elegido (TypeORM o Prisma) con migraciones versionadas.

**B5 — Modelo de datos y seed**
- `Product` (id, nombre, descripción, precio en centavos, stock, imagen).
- `Customer` (id, nombre, email, teléfono).
- `Transaction` (id, referencia, estado, monto del producto, tarifa base, tarifa de envío, total, id externo, cliente, producto, fechas).
- `Delivery` (id, transacción, dirección, ciudad, región, código postal, estado).
- Seed con 3 a 5 productos ficticios.
- Diagrama del modelo para el README.

**B6 — Productos**
- `GET /products` y `GET /products/:id`; un id inexistente devuelve 404.
- Casos de uso y repositorios con tests.

**B7 — Adaptador de la pasarela**
- Puerto `PaymentGatewayPort` y su adaptador HTTP.
- Funciones: obtener el token de aceptación del comercio, crear la transacción con la firma de integridad (SHA256 de referencia, monto en centavos, moneda y secreto) y consultar una transacción por id.
- Todas las llamadas devuelven `Result`; los errores de red y de la pasarela se convierten en errores de dominio.
- Tests con el cliente HTTP simulado.

### Fase 2

**B8 — Crear la transacción PENDING**
- `POST /transactions` recibe el producto, la cantidad, el cliente y la entrega.
- Valida que el producto exista y que haya stock suficiente.
- Calcula el total en el servidor (precio + tarifa base + tarifa de envío) y nunca confía en montos enviados por el cliente.
- Guarda el cliente, la transacción `PENDING` con una referencia única y la entrega asociada.
- Devuelve el id, la referencia y el desglose de montos.

**B9 — Procesar el pago**
- `POST /transactions/:id/pay` recibe el token de la tarjeta, las cuotas y el token de aceptación.
- Llama a la pasarela y consulta el estado hasta que sea final o se agote un tiempo límite.
- Es idempotente: una transacción que ya no está en `PENDING` no se vuelve a cobrar.

**B10 — Finalizar la transacción**
- Si el pago queda `APPROVED`: descuenta el stock de forma atómica (en una transacción de base de datos, con bloqueo o condición `stock >= cantidad`) y la entrega pasa a `ASSIGNED`.
- Si queda `DECLINED`, `ERROR` o `VOIDED`: guarda el estado y no toca el stock.
- Tests de cada camino del flujo ROP.

**B11 — Consultar transacción**
- `GET /transactions/:id` devuelve el estado y el desglose; si sigue en `PENDING`, sincroniza con la pasarela.
- Sirve para que el frontend retome el flujo tras recargar.

**B12 — Webhook (opcional)**
- `POST /webhooks/payments` valida el checksum del evento con el secreto de eventos.
- Reutiliza el caso de uso de B10 y es idempotente.

**B13 — API robusta y segura**
- Swagger en `/docs`.
- `ValidationPipe` global con `whitelist` y `forbidNonWhitelisted`, y DTOs con `class-validator`.
- Filtro de excepciones que traduce los errores de dominio a códigos HTTP correctos (400, 404, 409, 422, 502).
- Helmet, CORS restringido, rate limiting y logs sin datos sensibles.

### Fase 3

**F3 — Base de UI**
- Diseño mobile-first que se ve bien desde 375 × 667 (iPhone SE) hasta escritorio.
- Design tokens (colores, espaciado, tipografía) en Tailwind; flexbox y grid.
- Componentes base: Button, Input, Modal, Backdrop, Spinner y Badge.

**F4 — Pantalla de producto**
- Muestra la imagen, el nombre, la descripción, el precio formateado en COP y las unidades disponibles.
- Botón «Pagar con tarjeta de crédito», deshabilitado si no hay stock.
- Estados de carga y de error.

**F5 — Modal de tarjeta y entrega**
- Número de tarjeta con validación Luhn, formato por grupos y logo de VISA o Mastercard según el número.
- Fecha de vencimiento (no vencida), CVC, nombre del titular y cuotas.
- Datos de entrega y del cliente: nombre, email, teléfono, dirección y ciudad.
- Errores por campo y botón de continuar deshabilitado mientras el formulario no sea válido.

**F6 — Tokenización**
- Se obtiene el token de aceptación y se tokeniza la tarjeta directamente contra la pasarela con la llave pública.
- Solo se guarda el token, la marca y los últimos 4 dígitos.
- Se muestra el enlace a los términos y se pide aceptarlos.

**F7 — Resumen en backdrop**
- Muestra el monto del producto, la tarifa base, la tarifa de envío y el total, siguiendo el patrón backdrop de Material.
- Permite volver atrás para editar o pagar.

**F8 — Integración del pago**
- Crea la transacción, lanza el pago y consulta el estado.
- Bloquea el botón para evitar dobles envíos y muestra el estado de procesamiento.

**F9 — Resultado**
- Pantalla de aprobado o rechazado con la referencia y el monto.
- Botón para volver al producto, que recarga el stock actualizado y limpia el estado del checkout.

**F10 — Resiliencia**
- Al recargar se restaura el paso actual.
- Si hay una transacción `PENDING`, se reanuda la consulta de estado en lugar de cobrar de nuevo.
- Si el token de la tarjeta se perdió, el usuario vuelve a la pantalla 2 conservando los datos de entrega.

**F11 — Pulido**
- Probado en Chrome, Safari y Firefox, en móvil y en escritorio.
- Imágenes en WebP o AVIF con `loading="lazy"`, dimensiones fijas y sin desbordes.
- Accesibilidad: etiquetas, foco gestionado dentro del modal y contraste suficiente.

### Fase 4

**B14 / F12 — Cobertura**
- Cobertura por encima del 80 % en sentencias, ramas, funciones y líneas.
- Captura o tabla de resultados para el README.

**I2 — CI**
- Un workflow por app que ejecuta lint, tests y cobertura en cada PR hacia `develop` y `main`.

### Fase 5

**I3 — Docker:** Dockerfile multi-stage del backend, con usuario no root y una imagen final pequeña.

**I4 — Base de datos en AWS:** RDS PostgreSQL (free tier), con las migraciones y el seed ejecutados.

**I5 — API en AWS:** ECS Fargate, App Runner o Lambda, con HTTPS y los secretos en SSM Parameter Store o Secrets Manager.

**I6 — Frontend en AWS:** S3 y CloudFront con HTTPS y cabeceras de seguridad (CSP, HSTS, X-Content-Type-Options, Referrer-Policy), comprobadas con Mozilla Observatory.

**I7 — README final:** arquitectura, modelo de datos, enlace a Swagger o a la colección de Postman, resultados de cobertura, URLs desplegadas, decisiones técnicas y uso de IA.

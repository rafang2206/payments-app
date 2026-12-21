# payments-app

Checkout de un producto pagado con tarjeta de crédito a través de una pasarela de pagos externa, en su entorno **sandbox** (sin dinero real).

El cliente ve el producto y su stock, introduce los datos de la tarjeta y de entrega, revisa un resumen con las tarifas, paga y ve el resultado. El backend registra la transacción, cobra a través de la pasarela, asigna la entrega y actualiza el stock.

## Demo

| | URL |
|---|---|
| App | https://d3lhmxcozehxqf.cloudfront.net |
| API | https://d159xl27xc1375.cloudfront.net |
| Swagger (OpenAPI) | https://d159xl27xc1375.cloudfront.net/docs |
| Colección de Postman | [`docs/postman_collection.json`](docs/postman_collection.json) |

Tarjetas de prueba del sandbox: `4242 4242 4242 4242` termina en `APPROVED` y `4111 1111 1111 1111` en `DECLINED`. Sirven cualquier fecha futura, cualquier CVC de 3 dígitos y cualquier titular.

El despliegue es temporal: puede estar apagado cuando leas esto. Para levantarlo de nuevo, ver [`infra/README.md`](infra/README.md).

## Flujo

1. **Producto:** descripción, precio y unidades disponibles.
2. **Tarjeta y entrega:** un modal valida la tarjeta (Luhn, vencimiento, CVC), detecta VISA y Mastercard y pide los datos de envío. La tarjeta se tokeniza en el navegador.
3. **Resumen:** monto del producto, tarifa base y tarifa de envío, calculados por el servidor, en un backdrop.
4. **Estado final:** resultado del pago.
5. **Producto:** de vuelta al catálogo, con el stock actualizado.

Si el cliente recarga la página, retoma el paso en el que estaba. Un pago ya enviado nunca se repite: la app consulta su estado en vez de cobrar otra vez.

## Arquitectura

```mermaid
flowchart LR
    browser([Navegador])

    subgraph aws [AWS · us-east-1]
        cf_front[CloudFront<br/>frontend]
        s3[(S3 privado)]
        cf_api[CloudFront<br/>API]
        alb[ALB]
        subgraph vpc [VPC]
            ecs[ECS Fargate<br/>NestJS]
            rds[(RDS PostgreSQL<br/>subred privada)]
        end
        ssm[[SSM Parameter Store]]
    end

    gateway([Pasarela de pagos<br/>sandbox])

    browser -- HTTPS --> cf_front -- OAC --> s3
    browser -- HTTPS --> cf_api --> alb --> ecs
    ecs -- TLS verificado --> rds
    ssm -. secretos .-> ecs
    ecs -- HTTPS --> gateway
    browser -- tokeniza la tarjeta --> gateway
```

| Capa | Tecnología |
|---|---|
| Frontend | React 19, Vite, TanStack Router, Redux Toolkit y Tailwind CSS 4 |
| Backend | NestJS 12 (TypeScript, CommonJS), arquitectura hexagonal (Ports & Adapters) y Railway Oriented Programming |
| Base de datos | PostgreSQL 17 con TypeORM y migraciones versionadas |
| Tests | Jest (y React Testing Library en el frontend), con un mínimo del 80 % de cobertura |
| Infraestructura | AWS con Terraform: S3 y CloudFront, ECS Fargate, ALB, RDS, ECR y SSM |
| CI | GitHub Actions: auditoría de dependencias, lint, formato, tipos, tests con cobertura, build, imagen Docker y Terraform |

### Backend: hexagonal y ROP

Cada contexto (`products`, `customers`, `transactions`, `deliveries` y `payment-gateway`) se divide en tres capas:

- `domain/`: entidades, value objects, puertos y errores. No importa Nest, el ORM ni librerías HTTP.
- `application/`: casos de uso que reciben los puertos por constructor.
- `infrastructure/`: controllers, repositorios TypeORM y el adaptador de la pasarela.

El lint falla si `domain/` o `application/` importan infraestructura.

Los casos de uso devuelven `Result<T, DomainError>` y encadenan pasos con `flatMap` / `flatMapAsync`. Los errores de negocio son valores, nunca excepciones, y cada uno tiene un código estable (`INSUFFICIENT_STOCK`). Los controllers solo validan la entrada con Zod, llaman al caso de uso y traducen el resultado a HTTP.

Más detalle en [`apps/backend/README.md`](apps/backend/README.md) y [`apps/backend/AGENTS.md`](apps/backend/AGENTS.md).

### Frontend

- Redux Toolkit con un slice por responsabilidad: catálogo, checkout, tarjeta, pago, términos, cotización y transacción.
- Solo `checkout` y `transaction` se guardan en `localStorage`, con versión de esquema y validación al cargar. La tarjeta y su token viven solo en memoria.
- Diseño mobile-first, accesible: foco atrapado en el modal, fondo `inert` y contraste AA.
- Imágenes WebP con medidas fijas y carga diferida, salvo la primera del catálogo, que es el LCP.

Más detalle en [`apps/frontend/README.md`](apps/frontend/README.md).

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
        varchar status_message "motivo de la pasarela, opcional"
        integer quantity "mayor que 0"
        bigint product_amount_in_cents
        bigint base_fee_in_cents
        bigint delivery_fee_in_cents
        bigint total_in_cents "suma de los tres anteriores"
        varchar external_id "id de la pasarela, único, nulo hasta enviar el pago"
        timestamptz payment_requested_at "cuándo se pidió el pago; evita cobrar dos veces"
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

- **Stock:** lo que se puede vender es `stock - reserved_stock`.
  - Al abrir una compra se **reserva**: `reserved_stock` sube y `stock` no cambia.
  - Con el pago `APPROVED` se **reduce**: bajan los dos.
  - Con `DECLINED`, `ERROR` o `VOIDED`, o si la reserva vence sin haberse enviado el pago, solo se **libera**.

  Todo ocurre en una transacción de base de datos y es idempotente.
- **Montos:** en centavos de COP, como `bigint`. Los calcula siempre el servidor (precio × cantidad + tarifa base + tarifa de envío), y una restricción de la base de datos comprueba que el total sea la suma.
- **Tarjeta:** ninguna tabla guarda el número, el CVC, el titular, el vencimiento ni el token.
- **Integridad:** cada restricción tiene nombre y las claves foráneas usan `ON DELETE RESTRICT`.

## API

| Método y ruta | Qué hace |
|---|---|
| `GET /products`, `GET /products/:id`, `GET /products/:id/stock` | Catálogo y stock disponible |
| `GET /payment-terms`, `GET /card-encryption-key` | Lo que el navegador necesita de la pasarela y no puede pedirle directamente (CORS) |
| `POST /customers`, `GET /customers/:id` | Crea o actualiza el cliente por email |
| `POST /transactions/quote` | Desglose de la compra sin crear nada |
| `POST /transactions` | Abre la compra `PENDING`, reserva el stock y crea la entrega |
| `POST /transactions/:id/payment` | Cobra una sola vez con el token de la tarjeta |
| `GET /transactions/:id` | Estado de la compra; si sigue pendiente, lo consulta a la pasarela |
| `GET /deliveries/:id`, `PATCH /deliveries/:id` | La entrega, editable mientras la compra siga `PENDING` |
| `POST /webhooks/payments` | Eventos de la pasarela, con firma verificada |
| `GET /health`, `GET /ready` | Liveness y readiness |

Los errores siempre tienen la forma `{ statusCode, code, message }`. La tabla completa, con cuerpos y errores, está en [`apps/backend/README.md`](apps/backend/README.md#endpoints) y en Swagger.

## Tests y cobertura

| App | Tests | Sentencias | Ramas | Funciones | Líneas |
|---|---|---|---|---|---|
| Backend | 418 unitarios (64 archivos) y 97 e2e contra PostgreSQL (13 archivos) | 99,35 % | 100 % | 100 % | 99,31 % |
| Frontend | 336 unitarios y de componentes (42 archivos) | 99,51 % | 97,9 % | 99,15 % | 99,73 % |

- Los datos se obtienen con `pnpm test:cov` en cada app.
- El umbral del 80 % en las cuatro métricas está en la configuración de Jest, y el CI falla si alguna baja de ahí.
- Los e2e del backend levantan la app completa contra una base de datos real y simulan la pasarela.
- Detalle en los READMEs del [backend](apps/backend/README.md#tests-y-cobertura) y del [frontend](apps/frontend/README.md#tests-y-cobertura).

## Seguridad

Alineada con OWASP (ASVS y Top 10) en lo que aplica a este alcance:

- **HTTPS en todo:** CloudFront delante de la app y de la API. HSTS de 2 años, y la API rechaza HTTP plano en vez de redirigirlo.
- **Cabeceras:**
  - El frontend envía una CSP estricta, sin scripts ni estilos en línea y con `frame-ancestors 'none'`, además de `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP y CORP.
  - La API usa Helmet.
- **Datos de tarjeta:**
  - Se tokenizan en el navegador y el backend nunca ve el número.
  - El token vive solo en memoria y se envía una vez.
  - Nada de la tarjeta se guarda en la base de datos, en `localStorage` ni en logs.
- **Integridad del pago:** el servidor calcula los montos y firma la transacción. El body rechaza campos desconocidos, así que nadie puede fijar precios ni estados. Un pago se envía una sola vez aunque se repita la petición.
- **Entrada:**
  - Todo body se valida con Zod, los ids deben ser UUID y el body tiene un límite de 10 kB.
  - Rate limit por IP: 10 por minuto en las rutas que reservan stock o cobran, y 100 en el resto.
- **Webhook:** se verifica la firma en tiempo constante, y los eventos con monto o referencia ajenos se ignoran.
- **Secretos:** van en `.env` en local (ignorado por git) y en SSM Parameter Store en AWS. Las llaves de producción se rechazan al arrancar.
- **Infraestructura:**
  - RDS es privado y exige TLS verificado.
  - El ALB solo acepta a CloudFront, con una cabecera secreta.
  - Las tareas corren sin root y con el sistema de archivos de solo lectura.
  - El bucket S3 es privado y solo lo lee CloudFront.
- **Logs:** sin cuerpos, cabeceras ni parámetros de SQL, para que no lleguen datos personales.
- **Cadena de suministro:** el CI falla con vulnerabilidades `high` o `critical`, las acciones están fijadas por SHA y los proveedores de Terraform por hash.

## Decisiones técnicas

- **Reservar antes de cobrar.** El stock se reserva al abrir la compra y se descuenta solo con el pago aprobado. Así dos clientes no compran la última unidad, y un pago fallido no deja stock perdido. Las reservas vencen a los 15 minutos si el pago nunca se envió; una tarea programada las libera.
- **Un pago, una vez.** Antes de llamar a la pasarela, un `UPDATE` condicionado marca `payment_requested_at`. Si la pasarela no responde, la marca se mantiene, porque el pago pudo crearse. Desde ese momento la app consulta el estado en lugar de reintentar. El frontend hace lo mismo tras una recarga.
- **Tres caminos al estado final y una sola implementación.** La respuesta del pago, la consulta de estado y el webhook terminan en el mismo caso de uso, que bloquea la fila (`SELECT … FOR UPDATE`) y no hace nada si ya no está `PENDING`. Por eso el orden de llegada no importa.
- **El servidor calcula los montos.** El frontend pide una cotización para el resumen y nunca envía importes.
- **Cobro con tarjeta tokenizada en el navegador.** El backend expone los contratos de aceptación y la llave de cifrado, porque la pasarela no responde con cabeceras CORS. La tarjeta, en cambio, va directa del navegador a la pasarela.
- **Fargate sin NAT.** Las tareas usan IP pública en subredes públicas, y su grupo de seguridad solo admite al balanceador. RDS sigue en subredes privadas. Para un despliegue corto, esto evita el costo del NAT gateway.
- **Sin dominio propio.** CloudFront aporta HTTPS con `*.cloudfront.net`. Por eso el tramo de CloudFront al ALB va por HTTP, protegido por grupo de seguridad y cabecera secreta. Con un dominio se añadiría un certificado de ACM.
- **El repositorio no nombra la pasarela.** Todo usa términos genéricos (`PaymentGatewayPort`, `PAYMENT_*`). El origen de la pasarela para la CSP se lee de SSM al desplegar.

## Uso de IA

El proyecto se desarrolló con **Claude Code** (Anthropic) como asistente en la terminal, tal como sugiere la prueba:

- **Instrucciones versionadas:** [`AGENTS.md`](AGENTS.md) y el `AGENTS.md` de cada app fijan las reglas del producto, la arquitectura y el estilo. `CLAUDE.md` los importa. Las skills oficiales de NestJS están en `apps/backend/.claude/skills/`.
- **Trabajo por tareas:** cada tarea del [backlog](docs/BACKLOG.md) se planificó con la IA, que propuso e implementó los cambios con sus tests, ejecutó lint, tests y builds, y verificó los flujos en el navegador y contra AWS.
- **Revisión humana:** cada diff se revisó a mano antes de entrar, y los commits, los PRs y los merges se hicieron a mano tras esa revisión.
- **Lo que no pasó por la IA:** las credenciales de la pasarela y de AWS. Las llaves se cargan en `.env` y en SSM con un script que no las muestra. La IA ejecutó Terraform solo para validar y en modo `plan` de lectura; cada `apply` se lanzó a mano.

## Estructura

```
.
├── apps/
│   ├── backend/        API REST en NestJS
│   └── frontend/       SPA en React
├── docs/
│   ├── BACKLOG.md      Tareas por fases, criterios de aceptación y decisiones de diseño
│   └── postman_collection.json
├── infra/              Infraestructura en AWS con Terraform y scripts de despliegue
├── .github/workflows/  CI del backend, del frontend y de la infraestructura
├── AGENTS.md           Reglas del proyecto para agentes de IA (CLAUDE.md lo importa)
└── pnpm-workspace.yaml Workspace de pnpm con las dos apps
```

## Puesta en marcha en local

Requisitos: Node.js **22.12** o superior, pnpm **10** (`corepack enable` activa la versión fijada en `package.json`) y Docker.

```bash
pnpm install
```

Instala las dependencias de las dos apps desde la raíz.

```bash
docker compose up -d
```

Levanta PostgreSQL 17 en `localhost:5432` con dos bases de datos: `payments` para desarrollo y `payments_test` para los tests e2e. Solo escucha en `127.0.0.1`.

Copia `apps/backend/.env.example` a `apps/backend/.env` y `apps/frontend/.env.example` a `apps/frontend/.env`, y rellena las llaves de sandbox de la pasarela.

```bash
pnpm --filter backend migration:run
```

Aplica las migraciones a la base de datos de desarrollo.

```bash
pnpm --filter backend seed
```

Carga los productos de ejemplo.

```bash
pnpm dev:backend
```

Arranca la API en modo watch en `http://localhost:3000`.

```bash
pnpm dev:frontend
```

Arranca el frontend en `http://localhost:5173`.

## Scripts de la raíz

| Script | Qué hace |
|---|---|
| `pnpm dev:backend` | API en modo watch |
| `pnpm dev:frontend` | Frontend con recarga en caliente |
| `pnpm build` | Compila ambas apps |
| `pnpm lint` | Lint de ambas apps |
| `pnpm test` | Tests unitarios de las apps que los tienen |
| `pnpm test:cov` | Tests con informe de cobertura y umbral del 80 % |
| `pnpm test:e2e` | Tests end-to-end del backend (necesitan `docker compose up -d`) |

Cada app tiene además sus propios scripts; se ejecutan con `pnpm --filter backend <script>` o `pnpm --filter frontend <script>`.

## Despliegue

La infraestructura está en [`infra/`](infra/) con Terraform. Su README explica la arquitectura en detalle, los pasos de despliegue de cada parte, los costos y cómo borrarlo todo con `terraform destroy`.

## Forma de trabajo

- Cada tarea del [backlog](docs/BACKLOG.md) tiene un ID: `B#` backend, `F#` frontend, `I#` infraestructura y documentación.
- Una rama por tarea (`feature/<ID>-descripcion`) con un PR hacia `develop`.
- Commits con Conventional Commits y el ID como scope, por ejemplo `feat(B6): add products endpoint`.
- **CI** con GitHub Actions, un workflow por parte (`backend.yml`, `frontend.yml` e `infra.yml`), en cada PR y push hacia `develop` y `main` que cambie sus archivos:
  - Audita las dependencias y falla con vulnerabilidades `high` o `critical`.
  - Pasa lint, formato y tipos.
  - Ejecuta los tests con cobertura y falla por debajo del 80 %.
  - Compila las apps y construye la imagen Docker.
  - Valida Terraform.

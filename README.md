# payments-app

Checkout de un producto pagado con tarjeta de crédito a través de una pasarela de pagos externa, usando su entorno **sandbox** (sin dinero real).

El cliente ve el producto y su stock, introduce los datos de la tarjeta y de entrega, revisa un resumen con las tarifas, paga y ve el resultado. El backend registra la transacción, cobra a través de la pasarela, asigna la entrega y actualiza el stock.

> 🚧 Proyecto en desarrollo. El avance por tareas está en [`docs/BACKLOG.md`](docs/BACKLOG.md). Las URLs desplegadas, la documentación de la API, el modelo de datos y los resultados de cobertura se añadirán al completar las tareas correspondientes.

## Flujo

1. **Producto:** descripción, precio y unidades disponibles.
2. **Tarjeta y entrega:** modal con validación de la tarjeta (detección de VISA y Mastercard) y datos de envío.
3. **Resumen:** monto del producto, tarifa base y tarifa de envío, en un backdrop.
4. **Estado final:** resultado del pago.
5. **Producto:** de vuelta a la página del producto con el stock actualizado.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React 19, Vite, TanStack Router, Redux Toolkit, Tailwind CSS |
| Backend | NestJS 12 (TypeScript, CommonJS), arquitectura hexagonal (Ports & Adapters) y Railway Oriented Programming |
| Base de datos | PostgreSQL |
| Tests | Jest, con un mínimo del 80 % de cobertura en ambas apps |
| Despliegue | AWS (RDS PostgreSQL, ECS Fargate, CloudFront y S3) con Terraform |

## Estructura

```
.
├── apps/
│   ├── backend/        API REST en NestJS
│   └── frontend/       SPA en React
├── docs/
│   └── BACKLOG.md      Tareas por fases, criterios de aceptación y decisiones de diseño
├── infra/              Infraestructura en AWS con Terraform (ver infra/README.md)
├── AGENTS.md           Reglas del proyecto para agentes de IA (CLAUDE.md lo importa)
└── pnpm-workspace.yaml Workspace de pnpm con las dos apps
```

## Requisitos

- Node.js **22.12** o superior.
- pnpm **10** (`corepack enable` activa la versión fijada en `package.json`).
- Docker, para la base de datos local.

## Puesta en marcha

```bash
pnpm install
```

Instala las dependencias de las dos apps desde la raíz.

```bash
docker compose up -d
```

Levanta PostgreSQL 17 en `localhost:5432` con dos bases de datos: `payments` para desarrollo y `payments_test` para los tests e2e. Solo escucha en `127.0.0.1`.

```bash
pnpm --filter backend migration:run
```

Aplica las migraciones a la base de datos de desarrollo. Necesita el `.env` del backend (ver [`apps/backend/README.md`](apps/backend/README.md)).

```bash
pnpm --filter backend seed
```

Carga los productos de ejemplo. El modelo de datos está en [`apps/backend/README.md`](apps/backend/README.md#modelo-de-datos).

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

## Forma de trabajo

- Cada tarea del [backlog](docs/BACKLOG.md) tiene un ID: `B#` backend, `F#` frontend, `I#` infraestructura y documentación.
- Una rama por tarea (`feature/<ID>-descripcion`) con un PR hacia `develop`.
- Commits con Conventional Commits y el ID como scope, por ejemplo `feat(B6): add products endpoint`.
- Integración continua con GitHub Actions: un workflow por app (`.github/workflows/backend.yml` y `frontend.yml`) se ejecuta en cada PR y push hacia `develop` y `main` cuando cambian sus archivos. Audita las dependencias (falla con vulnerabilidades `high` o `critical`), pasa lint, formato y tipos, ejecuta los tests con cobertura (falla por debajo del 80 %) y el build, y guarda el informe de cobertura como artefacto.
- El desarrollo se apoya en asistentes de IA; sus instrucciones están en [`AGENTS.md`](AGENTS.md) y en el `AGENTS.md` de cada app.

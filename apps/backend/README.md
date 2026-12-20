# backend

API REST del checkout, en NestJS 12 (TypeScript, CommonJS) con arquitectura hexagonal y Railway Oriented Programming.

> La documentación de los endpoints (Swagger), el modelo de datos y las variables de entorno se añadirán con las tareas B2, B5 y B14 del [backlog](../../docs/BACKLOG.md).

## Scripts

Desde esta carpeta, o desde la raíz con `pnpm --filter backend <script>`:

| Script | Qué hace |
|---|---|
| `pnpm start:dev` | API en modo watch en `http://localhost:3000` |
| `pnpm build` | Compila a `dist/` |
| `pnpm start:prod` | Ejecuta la versión compilada |
| `pnpm test` | Tests unitarios (Jest) |
| `pnpm test:cov` | Tests con cobertura; falla por debajo del 80 % |
| `pnpm test:e2e` | Tests end-to-end |
| `pnpm lint` | Lint con oxlint |
| `pnpm format` | Formato con Prettier |

Las convenciones de código y de arquitectura están en [`AGENTS.md`](AGENTS.md).

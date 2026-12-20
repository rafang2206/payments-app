# frontend

SPA del checkout en React 19 con Vite, TanStack Router, Redux Toolkit y Tailwind CSS, diseñada primero para móvil.

> Las pantallas, el store de Redux, los tests y las variables de entorno se añadirán con las tareas F1 a F12 del [backlog](../../docs/BACKLOG.md).

## Scripts

Desde esta carpeta, o desde la raíz con `pnpm --filter frontend <script>`:

| Script | Qué hace |
|---|---|
| `pnpm dev` | Servidor de desarrollo en `http://localhost:5173` |
| `pnpm build` | Build de producción en `dist/` |
| `pnpm preview` | Sirve el build localmente |
| `pnpm lint` | Lint con ESLint |
| `pnpm format` | Formato con Prettier y correcciones de ESLint |
| `pnpm generate-routes` | Regenera `src/routeTree.gen.ts` |

Las rutas viven en `src/routes/` (rutas por archivos de TanStack Router). Las convenciones de código están en [`AGENTS.md`](AGENTS.md).

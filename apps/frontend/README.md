# frontend

SPA del checkout en React 19 con Vite, TanStack Router, Redux Toolkit y Tailwind CSS, diseñada primero para móvil.

> Las pantallas y el store de Redux se añadirán con las tareas F2 a F12 del [backlog](../../docs/BACKLOG.md).

## Configuración

```bash
cp .env.example .env
```

Copia la plantilla y rellena los valores. Si falta alguno o es inválido, la app no se renderiza y la consola del navegador indica cuál. Todas estas variables terminan en el bundle público, así que nunca deben contener secretos.

| Variable                  | Descripción                                                                     |
| ------------------------- | ------------------------------------------------------------------------------- |
| `VITE_API_URL`            | URL de la API del backend                                                       |
| `VITE_PAYMENT_API_URL`    | URL HTTPS de la API sandbox de la pasarela                                      |
| `VITE_PAYMENT_PUBLIC_KEY` | Llave pública sandbox de la pasarela (`pub_...`); se rechazan las de producción |

## Scripts

Desde esta carpeta, o desde la raíz con `pnpm --filter frontend <script>`:

| Script                 | Qué hace                                          |
| ---------------------- | ------------------------------------------------- |
| `pnpm dev`             | Servidor de desarrollo en `http://localhost:5173` |
| `pnpm build`           | Build de producción en `dist/`                    |
| `pnpm preview`         | Sirve el build localmente                         |
| `pnpm test`            | Tests unitarios (Jest y React Testing Library)    |
| `pnpm test:cov`        | Tests con cobertura; falla por debajo del 80 %    |
| `pnpm typecheck`       | Comprobación de tipos con TypeScript              |
| `pnpm lint`            | Lint con ESLint                                   |
| `pnpm format`          | Formato con Prettier y correcciones de ESLint     |
| `pnpm generate-routes` | Regenera `src/routeTree.gen.ts`                   |

Las rutas viven en `src/routes/` (rutas por archivos de TanStack Router). Las convenciones de código están en [`AGENTS.md`](AGENTS.md).

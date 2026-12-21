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

## Tests y cobertura

Resultado de `pnpm test:cov` al cerrar F12:

| Suite                                                     | Archivos | Tests |
| --------------------------------------------------------- | -------- | ----- |
| Unitarios y de componentes (Jest y React Testing Library) | 42       | 336   |

| Métrica    | Cobertura | Umbral |
| ---------- | --------- | ------ |
| Sentencias | 99,51 %   | 80 %   |
| Ramas      | 97,9 %    | 80 %   |
| Funciones  | 99,15 %   | 80 %   |
| Líneas     | 99,73 %   | 80 %   |

- `jest.config.js` fija el umbral del 80 % en las cuatro métricas: `pnpm test:cov` y el CI fallan si alguna baja de ahí.
- La cobertura cuenta todo `src/`, salvo el punto de entrada (`main.tsx`), el árbol de rutas generado y las devtools de desarrollo.
- Lo que queda sin cubrir son ramas de entorno: las devtools solo existen en desarrollo y el almacenamiento solo falta en navegadores que lo bloquean. También queda el reintento manual de un pago estancado desde la pantalla de productos: el botón está probado en el resumen, pero estancar un pago exige consultarlo 20 veces.
- Los tests usan el store real de Redux y simulan `fetch`: no llaman a la API ni a la pasarela.

Las rutas viven en `src/routes/` (rutas por archivos de TanStack Router). Las convenciones de código están en [`AGENTS.md`](AGENTS.md).

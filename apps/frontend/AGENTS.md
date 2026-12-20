# AGENTS.md — frontend

SPA en React para el checkout. Las reglas globales del proyecto están en el `AGENTS.md` de la raíz; este archivo añade las del frontend.

## Stack

- **React 19** con TypeScript estricto y **Vite**. Solo React: no se permite otro framework de UI.
- **TanStack Router** con rutas por archivos en `src/routes/`. `src/routeTree.gen.ts` se genera solo: no lo edites a mano.
- **Redux Toolkit** (obligatorio por la prueba) siguiendo Flux. Se añade en F2.
- **Tailwind CSS 4**, con flexbox y grid para el layout.
- Alias de imports: `#/*` apunta a `src/*`.

## Estructura

```
src/
  main.tsx, router.tsx
  routes/              rutas finas: solo componen pantallas de features
  app/                 store de Redux, hooks tipados (useAppDispatch, useAppSelector) y persistencia
  features/
    products/          slice, thunks, selectores y componentes de la pantalla de producto
    checkout/          paso actual, cliente, entrega; modal de tarjeta y resumen
    card/              datos de tarjeta y token, solo en memoria
    transaction/       creación, pago, consulta de estado y pantalla de resultado
  shared/
    ui/                componentes base: Button, Input, Modal, Backdrop, Spinner, Badge
    lib/               cliente HTTP, validación de tarjetas (Luhn, marca), formato de moneda
    config/            lectura tipada de import.meta.env
```

## Estado con Redux (Flux)

- La UI despacha acciones; los efectos (llamadas a la API y a la pasarela) viven en *thunks*; los componentes leen con selectores.
- Los componentes no llaman a `fetch` directamente.
- Se persiste en localStorage solo una lista blanca (`checkout`, `transaction`), con versión de esquema para descartar datos antiguos.
- **El slice `card` nunca se persiste.** El número, el CVC, el titular, el vencimiento y el token de la tarjeta solo existen en memoria, y el formulario se limpia al tokenizar. Si el usuario recarga antes de pagar, vuelve a introducir la tarjeta.
- Al recargar se restaura el paso del flujo. Si hay una transacción `PENDING`, se retoma la consulta de su estado; nunca se vuelve a cobrar.

## UI y UX

- **Mobile-first.** Referencia mínima: iPhone SE 2020 (375 × 667 en CSS). Nada puede desbordar la pantalla en ningún tamaño.
- Los montos que se muestran vienen siempre del backend, en centavos; se formatean como COP en la UI.
- Imágenes con dimensiones fijas, `loading="lazy"` y formatos modernos (WebP o AVIF).
- Accesibilidad: cada campo con su etiqueta, foco atrapado dentro del modal, contraste suficiente y estados de carga anunciados.
- Las devtools de TanStack solo se cargan en desarrollo.

## Configuración

Variables en `.env` (con `.env.example` sin valores): `VITE_API_URL`, `VITE_PAYMENT_API_URL` y `VITE_PAYMENT_PUBLIC_KEY`. Se leen solo a través de `src/shared/config`. La llave pública es la única llave de la pasarela que puede llegar al frontend.

## Tests

- **Jest** con `jsdom` y **React Testing Library** (se configura en F1). Los mocks son `jest.fn()`.
- Los tests van junto al código como `*.test.ts(x)`.
- Prueba el comportamiento visible (lo que el usuario ve y hace), no los detalles de implementación; reducers, selectores y utilidades se prueban como funciones puras.
- Cobertura mínima del 80 % en todas las métricas.

## Estilo

- Prettier sin punto y coma, con comillas simples y comas finales (`prettier.config.js`).
- ESLint con `@tanstack/eslint-config`: `pnpm lint`; formato con `pnpm format`.

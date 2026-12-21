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

- La UI despacha acciones; los efectos (llamadas a la API y a la pasarela) viven en _thunks_; los componentes leen con selectores.
- Los componentes no llaman a `fetch` directamente.
- Las llamadas al backend pasan por `apiRequest` de `#/shared/lib/http`, que une la ruta a `VITE_API_URL` (conservando su ruta, por ejemplo `/api`) y convierte todo fallo en un `ApiError` con el `code` estable de la API, o con `NETWORK_ERROR`, `HTTP_ERROR` o `INVALID_RESPONSE`. Cada feature tiene su `*Api.ts`, que comprueba la forma de la respuesta y se queda solo con los campos que usa la UI, y sus thunks en `*Thunks.ts`, que despachan las acciones del slice y guardan mensajes ya pensados para el usuario.
- El store se crea en `src/app/store.ts` (`makeStore` para tests, `setupStore` para la app). En los componentes usa `useAppDispatch` y `useAppSelector` de `src/app/hooks.ts`.
- Cada slice exporta sus acciones con nombres en pasado que describen lo ocurrido (`checkoutStarted`, `cardTokenized`) y sus selectores mediante `selectors` del slice.
- Se persiste en localStorage solo una lista blanca (`checkout`, `transaction`), en `src/app/persistence.ts`, con versión de esquema (`STORAGE_VERSION`) y validación de la estructura al cargar. Si cambias la forma de un slice persistido, sube la versión y actualiza la validación.
- **El slice `card` nunca se persiste.** Solo guarda en memoria el token, la marca, los últimos 4 dígitos, las cuotas y los tokens de aceptación de los contratos. El número, el CVC, el titular y el vencimiento nunca entran al store: viven en el estado local del formulario, que se limpia al tokenizar. Si el usuario recarga antes de pagar, vuelve a introducir la tarjeta.
- `checkoutReset` termina el flujo y limpia el checkout, la tarjeta y la transacción.
- **Formulario de pago y entrega** (`features/checkout/CheckoutDetailsModal.tsx`): se abre con el paso `details` y guarda sus valores en estado local. Las reglas son funciones puras: las de la tarjeta (Luhn, marca, vencimiento, CVC, titular) en `#/shared/lib/card` y las del formulario en `detailsForm.ts`, con los mismos límites que el backend. Los errores aparecen al salir de cada campo y «Continuar» sigue deshabilitado hasta que todo es válido. Al continuar, el thunk `submitDetails` tokeniza la tarjeta y solo después pasan al store el resultado de la tokenización (`cardTokenized`) y el cliente y la entrega (`detailsSubmitted`). Los datos de la tarjeta son un argumento del thunk y nunca entran al store.
- **Pasarela de pagos desde el navegador** (`features/card/paymentGatewayApi.ts`): solo `POST /tokens/cards`, para tokenizar la tarjeta, y solo con la llave pública. Es el único sitio que llama a la pasarela. La llave RSA para cifrar la tarjeta se pide al backend (`GET /card-encryption-key`), porque la pasarela no la entrega con cabeceras CORS. Todo fallo llega como `GatewayError` (`NETWORK_ERROR`, `REJECTED` para 4xx, `UNAVAILABLE` para 5xx, `INVALID_RESPONSE`). La tarjeta se envía siempre cifrada como JWE (`#/shared/lib/jwe`, con WebCrypto), nunca en claro. Nada de esto se registra en `console`.
- Los contratos de la pasarela (`paymentTerms`, en memoria) se piden al backend (`GET /payment-terms`, en `paymentTermsApi.ts`) al abrir el formulario: la pasarela no permite pedirlos desde el navegador (CORS). Antes de llamar a un endpoint de la pasarela desde el navegador, comprueba que traen cabeceras CORS tanto la consulta previa (`OPTIONS`) como la respuesta real: `GET /tokens/keys/tokenization` las trae en la primera y no en la segunda. El usuario los acepta con una casilla por contrato, con su enlace (`target="_blank"`, `rel="noopener noreferrer"`). Sin aceptar los dos no se puede continuar. Sus tokens sirven para un solo pago: el slice se vacía cuando un pago los usa (`cardTokenSpent`) o termina el flujo, y el siguiente formulario pide contratos nuevos.
- **Resumen** (`features/checkout/CheckoutSummary.tsx`): los montos se piden al backend (`POST /transactions/quote`, en `quoteApi.ts`, guardados en el slice en memoria `quote`) y nunca se calculan en el frontend. Si el paso es `summary` pero no hay token de tarjeta (tras recargar), `ProductsScreen` vuelve al formulario.
- **Pago** (`features/transaction/paymentThunks.ts`): `payPurchase` guarda el cliente, crea la transacción y paga una sola vez; después marca la transacción con `paymentSent`, borra el token (`cardTokenSpent`) y consulta el estado hasta que es final. El progreso de «Pagar» vive en el slice en memoria `payment` (`processing`, `stalled`, `failed`). Si un fallo deja la duda de si el pago llegó a la pasarela, se consulta su estado; nunca se repite el pago.
- **Resultado** (`features/transaction/PaymentResult.tsx`): con el paso `result`, muestra el estado final, la referencia, el número de transacción y el total. «Volver a los productos» (`finishPurchase`) termina el flujo con `checkoutReset` y vuelve a pedir el catálogo, para mostrar el stock actualizado.
- Al recargar se restaura el paso del flujo. Si hay una transacción `PENDING` con el pago enviado, `resumePayment` retoma la consulta de su estado; nunca se vuelve a cobrar.
- **Un pago se cobra una vez.** `paymentSent` se marca antes de que salga la petición de pago. Solo vuelve a `false` (`paymentNotSent`) cuando consta que no se cobró: la API dice `paymentSent: false` o la pasarela rechazó la petición. Una compra `PENDING` sin pagar se reutiliza mientras su `purchaseKey` (`purchaseKeyOf`) coincida con lo que se compra, para no reservar las unidades dos veces.

## UI y UX

- **Mobile-first.** Referencia mínima: iPhone SE 2020 (375 × 667 en CSS). Nada puede desbordar la pantalla en ningún tamaño.
- Los montos que se muestran vienen siempre del backend, en centavos; se formatean con `formatCop` de `#/shared/lib/money` (`$ 250.000`, con decimales solo si hay centavos).
- Imágenes con dimensiones fijas, `loading="lazy"` y formatos modernos (WebP o AVIF); solo la de la primera tarjeta del catálogo (el LCP) va con `priority` (`eager` y `fetchpriority="high"`). Los textos que escribe el usuario (email, dirección) llevan `wrap-anywhere` para no desbordar en 320 px. Las de los productos están en `public/products/` (WebP de 800 × 800); la API devuelve su ruta (`/products/<nombre>.webp`).
- Accesibilidad: cada campo con su etiqueta, foco atrapado dentro del modal, contraste suficiente y estados de carga anunciados.
- Las devtools de TanStack solo se cargan en desarrollo.

### Design tokens y componentes base

- Los tokens viven en `@theme` de `src/styles.css`, con nombres semánticos: `primary`, `ink` (texto), `muted` y `subtle` (texto secundario), `canvas` y `surface` (fondos), `line` (bordes), y `success`, `danger`, `warning` e `info` con su variante `-soft` de fondo. Usa esas clases (`bg-primary`, `text-muted`, `border-line`), nunca colores sueltos de la paleta ni hexadecimales: así el aspecto cambia en un solo sitio. Todo par de texto y fondo cumple el contraste AA (4.5:1).
- Formas y movimiento: `rounded-control` (botones y campos), `rounded-card`, `shadow-card`, `shadow-overlay`, y las animaciones `fade-in` y `sheet-in`, siempre con `motion-safe:`.
- Los componentes base se importan de `#/shared/ui`:
  - `AppShell`: cabecera, columna centrada (`max-w-5xl`) y pie con el aviso de sandbox. Lo monta la ruta raíz.
  - `Button`: variantes `primary`, `secondary` y `ghost`; tamaños `md` (44 px) y `lg` (48 px); `loading` lo bloquea y muestra un spinner, con `loadingText` opcional. Úsalo en toda acción que llame a la API, para evitar dobles envíos.
  - `Input`: etiqueta, `hint` y `error` enlazados al campo (`aria-describedby`, `aria-invalid`); `trailing` para el logo de la marca. El texto es de 16 px para que iOS no haga zoom.
  - `Modal`: hoja inferior en móvil y tarjeta centrada desde `sm`. Atrapa el foco, cierra con Escape, el fondo o la X, bloquea el scroll, deja `inert` la página de fondo y devuelve el foco. `dismissible={false}` mientras se procesa un pago; `initialFocus` para enfocar el primer campo.
  - `Checkbox`: casilla con etiqueta (que puede llevar enlaces) y área táctil de 44 px.
  - `Backdrop`, `Spinner` (con `label` es una región `status` que se anuncia; sin él es decorativo) y `Badge` (tonos `neutral`, `success`, `danger`, `warning` e `info`).
- `Select` es un select nativo con etiqueta (en móvil abre el selector del teléfono).
- Los textos de la interfaz van en español; el código, en inglés. `cn()` de `#/shared/lib/cn` une clases condicionales.

## Configuración

Variables en `.env` (con `.env.example` sin valores): `VITE_API_URL`, `VITE_PAYMENT_API_URL` y `VITE_PAYMENT_PUBLIC_KEY`.

- Se leen solo con `import { env } from '#/shared/config'`; nunca con `import.meta.env` directamente.
- `src/shared/config` las valida al arrancar (`main.tsx` lo importa primero) y detiene la app si falta alguna o es inválida.
- Toda variable nueva se añade a `src/shared/config/env.ts`, `src/vite-env.d.ts`, `.env.example` y `test/fixtures/env.ts`.
- Todo `VITE_*` acaba en el bundle público: la llave pública es la única llave de la pasarela que puede llegar al frontend, y nunca un secreto.

## Tests

- **Jest** con `jsdom` y **React Testing Library**. Los mocks son `jest.fn()`.
- El entorno es `test/jsdom-environment.cjs`: `@jest/environment-jsdom-abstract` con un `jsdom` actual, en lugar de `jest-environment-jsdom`, que fija jsdom 26 y arrastra un `parse5` vulnerable. Para actualizar jsdom basta con subir su versión en `devDependencies`.
- Jest transforma el código con Babel 7, configurado dentro de `jest.config.js`; no añadas un `babel.config` al proyecto. Babel no comprueba tipos: ejecuta también `pnpm typecheck`.
- En los tests, `import.meta.env` se reescribe a `process.env`, y `jest.setup.ts` carga los valores falsos de `test/fixtures/env.ts`.
- Los paquetes solo ESM no se pueden importar en Jest: carga ese tipo de dependencias de forma diferida o simúlalas (por ejemplo, las devtools solo se cargan en desarrollo).
- Los tests van junto al código como `*.test.ts(x)`.
- `test/fixtures/render.tsx` (`renderWithStore`) renderiza con un store real, precargado si hace falta; `test/fixtures/fetch.ts` (`mockFetch`) sustituye el `fetch` global, que jsdom no tiene, con respuestas en orden; `test/fixtures/state.ts` tiene los _builders_ de datos; `test/fixtures/gateway.ts`, los contratos falsos, un par de llaves RSA de usar y tirar y `decryptJwe` para comprobar lo que se cifra.
- jsdom no trae WebCrypto ni `TextEncoder`: `jest.setup.ts` toma los de Node (los mismos estándares del navegador) solo si faltan.
- Comandos: `pnpm test`, `pnpm test:cov` y `pnpm typecheck`.
- Prueba el comportamiento visible (lo que el usuario ve y hace), no los detalles de implementación; reducers, selectores y utilidades se prueban como funciones puras.
- Cobertura mínima del 80 % en todas las métricas.

## Estilo

- Prettier sin punto y coma, con comillas simples y comas finales (`prettier.config.js`).
- ESLint con `@tanstack/eslint-config`: `pnpm lint`; formato con `pnpm format`.

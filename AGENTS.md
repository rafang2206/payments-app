# AGENTS.md

Instrucciones para agentes de IA que trabajan en este repositorio. Cada app tiene además su propio `AGENTS.md` con las reglas de su stack.

## El proyecto

Checkout de un producto pagado con tarjeta de crédito a través de una pasarela de pagos externa, en su entorno sandbox. Flujo de 5 pantallas: producto → datos de tarjeta y entrega → resumen → estado final → producto con el stock actualizado.

| Ruta | Contenido |
|---|---|
| `apps/backend` | API REST en NestJS con arquitectura hexagonal y ROP. Ver `apps/backend/AGENTS.md`. |
| `apps/frontend` | SPA en React con Redux Toolkit. Ver `apps/frontend/AGENTS.md`. |
| `infra` | Infraestructura en AWS con Terraform. Ver `infra/README.md`. |
| `docs/BACKLOG.md` | Backlog por fases, tareas, criterios de aceptación y decisiones de diseño. |

El gestor de paquetes es **pnpm**.

## Forma de trabajo

- **Backlog:** toda tarea tiene un ID en `docs/BACKLOG.md` (`B#` backend, `F#` frontend, `I#` infraestructura y documentación). Al empezar una tarea, cambia su estado a `🟦 En progreso`; al abrir su PR, a `🟨 En revisión`; al fusionarla, a `✅ Hecho`. Cumple sus criterios de aceptación.
- **Ramas:** `feature/<ID>-descripcion-corta`, creadas desde `develop`, con un PR por tarea hacia `develop`.
- **Commits:** Conventional Commits con el ID como scope: `feat(B6): add products endpoint`.
- **Idioma:** código, identificadores y commits en inglés; documentación en español.

### Definición de hecho

- La tarea incluye sus tests unitarios con **Jest**, y la cobertura de la app no baja del **80 %** (sentencias, ramas, funciones y líneas).
- Lint y tests en verde.
- Se cumplen las reglas del producto de abajo.

## Reglas del producto (no negociables)

1. **No nombrar la pasarela.** El repositorio es público y ningún archivo, identificador, commit ni texto puede contener el nombre comercial de la pasarela. Usa términos genéricos: `payment gateway`, `PaymentGatewayPort`, `PAYMENT_*`.
2. **Secretos fuera del repo.** Las llaves y secretos van en `.env` (ignorado por git); en el repo solo existe `.env.example` sin valores. Nunca escribas llaves, tokens ni secretos en código, tests, logs o documentación.
3. **Solo sandbox.** Toda integración usa la URL y las llaves de sandbox. No hay dinero real.
4. **No almacenar datos de tarjeta.** La tarjeta se tokeniza en el navegador con la llave pública. El número, el CVC, el titular, el vencimiento y el token no se guardan en la base de datos, ni en localStorage, ni en el estado persistido de Redux, ni en logs. El token vive solo en memoria y se envía una única vez al backend, que lo reenvía a la pasarela y lo descarta.
5. **Reservar stock no es reducir stock.** Cada producto tiene `stock` y `reservedStock`; lo disponible es `stock - reservedStock`.
   - Al crear la transacción `PENDING` se **reserva** la cantidad de forma atómica; el `stock` no cambia.
   - Solo con el pago `APPROVED` se **reduce** el stock (`stock` y `reservedStock` bajan juntos).
   - Con `DECLINED`, `ERROR` o `VOIDED`, o si la reserva vence sin haberse enviado a la pasarela, solo se **libera** la reserva.
   - Todas las operaciones son idempotentes.
6. **Los montos se calculan en el servidor,** en centavos de COP: precio × cantidad + tarifa base + tarifa de envío. El frontend solo muestra el desglose que devuelve la API.

# AGENTS.md — backend

API REST en NestJS. Las reglas globales del proyecto están en el `AGENTS.md` de la raíz; este archivo añade las del backend.

## NestJS

La versión de NestJS de esta app (12) probablemente es más nueva que la que conoces. https://docs.nestjs.com/llms.txt indexa su documentación, con una página en markdown por capítulo: busca ahí antes de fiarte de la memoria. Las skills oficiales de Nest están en `.claude/skills/` y se actualizan con `npx @nestjs/skills add` (instálalas solo para Claude Code, para no volver a crear `.agents/`). La skill de testing asume Vitest en proyectos ESM, pero aquí manda `package.json`: este proyecto usa Jest.

Antes de añadir una librería o escribir algo propio, revisa si Nest tiene un paquete oficial. Los que aplican a este proyecto:

- Configuración: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md).
- Base de datos: [`@nestjs/typeorm`](https://docs.nestjs.com/data/typeorm.md) o [`@nestjs/drizzle`](https://docs.nestjs.com/data/drizzle.md) (se decide en B4).
- OpenAPI: [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md).
- Rate limiting: [`@nestjs/throttler`](https://docs.nestjs.com/security/rate-limiting.md). Health checks: [`@nestjs/terminus`](https://docs.nestjs.com/reliability/terminus.md).
- Tareas programadas: [`@nestjs/schedule`](https://docs.nestjs.com/application/task-scheduling.md). Reintentos y timeouts: [`@nestjs/resilience`](https://docs.nestjs.com/reliability/resilience.md).
- Idempotencia: [`@nestjs/idempotency`](https://docs.nestjs.com/reliability/idempotency.md). Webhooks: [`@nestjs/webhooks`](https://docs.nestjs.com/http/webhooks.md).

Los paquetes de Nest son solo ESM, y este proyecto también: los imports relativos terminan en `.js` y `__dirname` no existe (usa `import.meta.dirname`).

## Arquitectura hexagonal (Ports & Adapters)

```
src/
  main.ts
  app.module.ts
  shared/
    domain/            Result, errores de dominio base
    infrastructure/    config, filtros de excepciones, base de datos
  modules/
    <contexto>/        products, customers, transactions, deliveries, payment-gateway
      domain/          entidades, value objects, puertos (interfaces) y errores del contexto
      application/     casos de uso
      infrastructure/
        http/          controllers y DTOs
        persistence/   entidades del ORM, repositorios y mappers dominio ↔ ORM
        gateways/      adaptadores a servicios externos
      <contexto>.module.ts
```

- `domain/` no importa nada de Nest, del ORM ni de librerías HTTP.
- `application/` depende solo de `domain/`. Los casos de uso reciben los puertos por inyección, registrados con un token (`Symbol`) y `useClass` en el módulo.
- Los **controllers no contienen lógica de negocio**: validan la entrada con DTOs, llaman a un caso de uso y traducen el resultado a HTTP.
- Las entidades del ORM no salen de `infrastructure/`; siempre se mapean a entidades de dominio.

## Railway Oriented Programming

- Usa el tipo `Result<T, E>` de `src/shared/domain/result.ts` (se crea en B3) con `ok`, `fail`, `map`, `flatMap` y `match`.
- Los casos de uso devuelven `Promise<Result<T, DomainError>>` y encadenan pasos con `flatMap`; los errores de negocio **no se lanzan** con `throw`.
- Los adaptadores convierten las excepciones externas (red, ORM, pasarela) en `Result` fallidos con errores de dominio.
- Un filtro o mapper en `infrastructure/http` traduce cada error de dominio a su código HTTP (400, 404, 409, 422, 502) sin exponer trazas.

## Datos y seguridad

- Montos siempre enteros en centavos de COP.
- Las operaciones de stock (reservar, reducir, liberar) son atómicas y van dentro de una transacción de base de datos.
- Nunca registres en logs el token de tarjeta, las llaves de la pasarela ni datos personales completos.
- Validación global con `whitelist` y `forbidNonWhitelisted`; cada endpoint valida casos reales (ids mal formados, cantidades no positivas, recursos inexistentes, estados no permitidos).

## Tests

- **Jest** es el framework obligatorio (la migración desde Vitest se hace en B1): los mocks son `jest.fn()`, no `vi.fn()`.
- Los tests unitarios van junto al código como `*.spec.ts`; los e2e, en `test/`.
- Comandos: `pnpm test`, `pnpm test:cov` y `pnpm test:e2e`.
- Prueba los casos de uso con los puertos simulados, cubriendo tanto el camino `ok` como cada `fail`.
- Cobertura mínima del 80 % en todas las métricas. Se excluyen `main.ts`, los `*.module.ts`, las migraciones y los seeds.

## Estilo

- Prettier con comillas simples y comas finales (`.prettierrc`); lint con `pnpm lint` (oxlint).
- `src/main.ts` crea la app y escucha en `PORT` (3000 por defecto). `AppController` y `AppService` son ejemplos del generador y se eliminarán.

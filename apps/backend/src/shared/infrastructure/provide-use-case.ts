import type { FactoryProvider, InjectionToken } from '@nestjs/common';

/**
 * Registers a use case. Use cases live in `application/`, which cannot depend
 * on Nest, so they carry no `@Injectable()`: Nest builds them from the ports
 * listed here, in the order of their constructor.
 *
 * ```ts
 * providers: [provideUseCase(RegisterCustomerUseCase, [CUSTOMER_REPOSITORY, ID_GENERATOR, CLOCK])]
 * ```
 */
export function provideUseCase<T, A extends unknown[]>(
  UseCase: new (...ports: A) => T,
  inject: InjectionToken[],
): FactoryProvider<T> {
  return {
    provide: UseCase,
    inject,
    useFactory: (...ports: unknown[]) => new UseCase(...(ports as A)),
  };
}

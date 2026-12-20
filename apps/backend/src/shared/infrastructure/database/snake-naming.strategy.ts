import { DefaultNamingStrategy, NamingStrategyInterface } from 'typeorm';

/** `reservedStock` → `reserved_stock`. */
export function toSnakeCase(name: string): string {
  return name
    .replace(/([a-z\d])([A-Z])/g, '$1_$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .toLowerCase();
}

/**
 * Names columns in snake_case, the PostgreSQL convention, while the entities
 * keep camelCase properties. Explicit names in the decorators are kept as
 * written.
 */
export class SnakeNamingStrategy
  extends DefaultNamingStrategy
  implements NamingStrategyInterface
{
  override columnName(
    propertyName: string,
    customName: string | undefined,
    embeddedPrefixes: string[],
  ): string {
    return (
      customName ?? toSnakeCase([...embeddedPrefixes, propertyName].join('_'))
    );
  }

  override joinColumnName(
    relationName: string,
    referencedColumnName: string,
  ): string {
    return toSnakeCase(`${relationName}_${referencedColumnName}`);
  }
}

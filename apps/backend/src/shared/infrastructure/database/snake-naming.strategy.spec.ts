import { SnakeNamingStrategy, toSnakeCase } from './snake-naming.strategy';

describe('toSnakeCase', () => {
  it.each([
    ['id', 'id'],
    ['reservedStock', 'reserved_stock'],
    ['priceInCents', 'price_in_cents'],
    ['productAmountInCents', 'product_amount_in_cents'],
    ['externalID', 'external_id'],
    ['HTTPStatus', 'http_status'],
    ['address2', 'address2'],
  ])('turns %s into %s', (name, expected) => {
    expect(toSnakeCase(name)).toBe(expected);
  });
});

describe('SnakeNamingStrategy', () => {
  const strategy = new SnakeNamingStrategy();

  it('names columns in snake_case', () => {
    expect(strategy.columnName('reservedStock', undefined, [])).toBe(
      'reserved_stock',
    );
  });

  it('keeps an explicit column name', () => {
    expect(strategy.columnName('reservedStock', 'held', [])).toBe('held');
  });

  it('prefixes the columns of embedded entities', () => {
    expect(strategy.columnName('postalCode', undefined, ['address'])).toBe(
      'address_postal_code',
    );
  });

  it('names join columns in snake_case', () => {
    expect(strategy.joinColumnName('product', 'id')).toBe('product_id');
  });
});

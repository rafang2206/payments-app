import { productProps } from '../../../../test/fixtures/entities';
import { Product } from './product';

const errorCode = (result: ReturnType<typeof Product.create>) =>
  result.match({ ok: () => null, fail: (error) => error.code });

describe('Product', () => {
  describe('create', () => {
    it('builds a valid product with trimmed texts', () => {
      const result = Product.create(
        productProps({ name: '  Lámpara  ', description: ' LED ' }),
      );

      expect(result.ok).toBe(true);
      expect(result).toMatchObject({
        value: { name: 'Lámpara', description: 'LED', stock: 10 },
      });
    });

    it('accepts a product whose units are all reserved', () => {
      expect(
        Product.create(productProps({ stock: 3, reservedStock: 3 })).ok,
      ).toBe(true);
    });

    it.each([
      [{ name: ' ' }, 'INVALID_NAME'],
      [{ description: '' }, 'INVALID_DESCRIPTION'],
      [{ priceInCents: 0 }, 'INVALID_PRICE_IN_CENTS'],
      [{ priceInCents: 10.5 }, 'INVALID_PRICE_IN_CENTS'],
      [{ stock: -1 }, 'INVALID_STOCK'],
      [{ reservedStock: -1 }, 'INVALID_RESERVED_STOCK'],
      [{ stock: 2, reservedStock: 3 }, 'INVALID_RESERVED_STOCK'],
      [{ imageUrl: '' }, 'INVALID_IMAGE_URL'],
    ])('rejects %p with %s', (overrides, code) => {
      expect(errorCode(Product.create(productProps(overrides)))).toBe(code);
    });
  });

  it('restores a stored product as it is', () => {
    const props = productProps();

    expect(Product.restore(props)).toMatchObject(props);
  });

  it('computes the available stock as stock minus reserved stock', () => {
    expect(
      Product.restore(productProps({ stock: 10, reservedStock: 4 }))
        .availableStock,
    ).toBe(6);
  });
});

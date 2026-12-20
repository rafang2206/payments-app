import { deliveryProps } from '../../../../test/fixtures/entities';
import { Delivery } from './delivery';

const errorCode = (result: ReturnType<typeof Delivery.create>) =>
  result.match({ ok: () => null, fail: (error) => error.code });

describe('Delivery', () => {
  describe('create', () => {
    it('builds a valid delivery with trimmed fields', () => {
      const result = Delivery.create(
        deliveryProps({ city: ' Medellín ', postalCode: ' 050021 ' }),
      );

      expect(result).toMatchObject({
        ok: true,
        value: { city: 'Medellín', postalCode: '050021' },
      });
    });

    it.each([null, '', '   '])(
      'stores a postal code of %p as null',
      (postalCode) => {
        expect(Delivery.create(deliveryProps({ postalCode }))).toMatchObject({
          ok: true,
          value: { postalCode: null },
        });
      },
    );

    it.each([
      [{ address: '' }, 'INVALID_ADDRESS'],
      [{ city: ' ' }, 'INVALID_CITY'],
      [{ region: '' }, 'INVALID_REGION'],
      [{ postalCode: '1234567890123' }, 'INVALID_POSTAL_CODE'],
    ])('rejects %p with %s', (overrides, code) => {
      expect(errorCode(Delivery.create(deliveryProps(overrides)))).toBe(code);
    });
  });

  it('restores a stored delivery as it is', () => {
    const props = deliveryProps();

    expect(Delivery.restore(props)).toMatchObject(props);
  });
});

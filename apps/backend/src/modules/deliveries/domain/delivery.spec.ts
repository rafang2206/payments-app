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

describe('Delivery.changeAddress', () => {
  const NOW = new Date('2026-01-15T11:00:00.000Z');
  const pending = Delivery.restore(deliveryProps());

  it('changes only the given fields and moves updatedAt', () => {
    expect(pending.changeAddress({ city: ' Bogotá ' }, NOW)).toMatchObject({
      ok: true,
      value: {
        city: 'Bogotá',
        address: pending.address,
        postalCode: pending.postalCode,
        createdAt: pending.createdAt,
        updatedAt: NOW,
      },
    });
  });

  it('removes the postal code with null and keeps it when undefined', () => {
    expect(pending.changeAddress({ postalCode: null }, NOW)).toMatchObject({
      value: { postalCode: null },
    });
    expect(
      pending.changeAddress({ postalCode: undefined, city: 'Cali' }, NOW),
    ).toMatchObject({ value: { postalCode: '050021', city: 'Cali' } });
  });

  it('validates the new values', () => {
    const result = pending.changeAddress({ address: ' ' }, NOW);

    expect(result.match({ ok: () => '', fail: (e) => e.code })).toBe(
      'INVALID_ADDRESS',
    );
  });

  it.each(['ASSIGNED', 'CANCELLED'] as const)(
    'refuses to change a %s delivery',
    (status) => {
      const delivery = Delivery.restore(deliveryProps({ status }));

      expect(delivery.isEditable).toBe(false);
      expect(
        delivery
          .changeAddress({ city: 'Cali' }, NOW)
          .match({ ok: () => '', fail: (e) => e.code }),
      ).toBe('DELIVERY_NOT_EDITABLE');
    },
  );

  it('is editable while pending', () => {
    expect(pending.isEditable).toBe(true);
  });
});

import { updateDeliveryAddressSchema } from './delivery.schemas';

describe('updateDeliveryAddressSchema', () => {
  it('accepts any subset of the address, trimmed', () => {
    expect(
      updateDeliveryAddressSchema.parse({ city: ' Cali ', postalCode: null }),
    ).toEqual({ city: 'Cali', postalCode: null });
  });

  it.each([
    [{}],
    [{ status: 'ASSIGNED' }],
    [{ city: '' }],
    [{ address: null }],
    [{ postalCode: '1234567890123' }],
  ])('rejects %p', (body) => {
    expect(updateDeliveryAddressSchema.safeParse(body).success).toBe(false);
  });
});

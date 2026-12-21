import { registerCustomerSchema } from './customer.schemas';

const ana = {
  fullName: 'Ana Gómez',
  email: 'ana.gomez@example.com',
  phone: '+57 300-123-4567',
};

describe('registerCustomerSchema', () => {
  it('accepts a valid customer', () => {
    expect(registerCustomerSchema.parse(ana)).toEqual(ana);
  });

  it.each([
    [{ ...ana, email: 'ana@' }],
    [{ ...ana, phone: '300' }],
    [{ ...ana, phone: '300 abc 4567' }],
    [{ ...ana, fullName: 'x'.repeat(121) }],
    [{ ...ana, role: 'admin' }],
  ])('rejects %p', (body) => {
    expect(registerCustomerSchema.safeParse(body).success).toBe(false);
  });
});

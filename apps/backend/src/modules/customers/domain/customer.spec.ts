import { customerProps } from '../../../../test/fixtures/entities';
import { Customer } from './customer';

const errorCode = (result: ReturnType<typeof Customer.create>) =>
  result.match({ ok: () => null, fail: (error) => error.code });

describe('Customer', () => {
  describe('create', () => {
    it('normalises the name, the email and the phone', () => {
      const result = Customer.create(
        customerProps({
          fullName: ' Ana Gómez ',
          email: ' Ana.Gomez@Example.com',
          phone: '+57 300 123-4567',
        }),
      );

      expect(result).toMatchObject({
        ok: true,
        value: {
          fullName: 'Ana Gómez',
          email: 'ana.gomez@example.com',
          phone: '+573001234567',
        },
      });
    });

    it('accepts a phone without country code', () => {
      expect(Customer.create(customerProps({ phone: '3001234567' })).ok).toBe(
        true,
      );
    });

    it.each([
      [{ fullName: '' }, 'INVALID_FULL_NAME'],
      [{ email: 'ana@' }, 'INVALID_EMAIL'],
      [{ phone: '12345' }, 'INVALID_PHONE'],
      [{ phone: '+57 300 ABC 4567' }, 'INVALID_PHONE'],
      [{ phone: '1234567890123456' }, 'INVALID_PHONE'],
    ])('rejects %p with %s', (overrides, code) => {
      expect(errorCode(Customer.create(customerProps(overrides)))).toBe(code);
    });
  });

  it('restores a stored customer as it is', () => {
    const props = customerProps();

    expect(Customer.restore(props)).toMatchObject(props);
  });
});

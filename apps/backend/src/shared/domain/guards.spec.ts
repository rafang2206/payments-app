import { ValidationError } from './domain-error';
import {
  email,
  nonEmptyText,
  nonNegativeInteger,
  positiveInteger,
} from './guards';
import { fail, ok } from './result';

const invalid = (code: string) =>
  expect.objectContaining({
    ok: false,
    error: expect.objectContaining({ code }) as ValidationError,
  });

describe('guards', () => {
  describe('nonEmptyText', () => {
    it('trims the text', () => {
      expect(nonEmptyText('name', '  Lamp ', 10)).toEqual(ok('Lamp'));
    });

    it.each(['', '   ', 'x'.repeat(11)])('rejects %p', (value) => {
      expect(nonEmptyText('fullName', value, 10)).toEqual(
        invalid('INVALID_FULL_NAME'),
      );
    });
  });

  describe('positiveInteger', () => {
    it('accepts a positive integer', () => {
      expect(positiveInteger('quantity', 3)).toEqual(ok(3));
    });

    it.each([0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
      'rejects %p',
      (value) => {
        expect(positiveInteger('quantity', value)).toEqual(
          invalid('INVALID_QUANTITY'),
        );
      },
    );
  });

  describe('nonNegativeInteger', () => {
    it.each([0, 7])('accepts %p', (value) => {
      expect(nonNegativeInteger('stock', value)).toEqual(ok(value));
    });

    it.each([-1, 0.5])('rejects %p', (value) => {
      expect(nonNegativeInteger('reservedStock', value)).toEqual(
        invalid('INVALID_RESERVED_STOCK'),
      );
    });
  });

  describe('email', () => {
    it('trims and lowercases the address', () => {
      expect(email('  Ana.Gomez@Example.COM ')).toEqual(
        ok('ana.gomez@example.com'),
      );
    });

    it.each(['', 'ana', 'ana@example', 'ana gomez@example.com', '@x.co'])(
      'rejects %p',
      (value) => {
        expect(email(value)).toEqual(
          fail(new ValidationError('INVALID_EMAIL', 'email is not valid')),
        );
      },
    );

    it('rejects addresses longer than 254 characters', () => {
      expect(email(`${'a'.repeat(250)}@x.co`)).toEqual(
        invalid('INVALID_EMAIL'),
      );
    });
  });
});

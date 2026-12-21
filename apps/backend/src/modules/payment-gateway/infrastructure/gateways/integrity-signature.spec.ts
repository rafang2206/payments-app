import { integritySignature } from './integrity-signature';

describe('integritySignature', () => {
  const payment = {
    reference: 'sk8-438k4-xmxm392-sn2m',
    amountInCents: 2490000,
    currency: 'COP',
  };

  it('hashes reference, amount, currency and secret with SHA-256 in hex', () => {
    // Computed apart with: printf '%s' '<reference><amount><currency><secret>' | shasum -a 256
    expect(integritySignature(payment, 'test_integrity_fakeSecret')).toBe(
      '66f3c2393a1a2330487f3a48caa0cdd0a8f9d7000caab0762276670c04bebec2',
    );
  });

  it('changes with the amount, so a client cannot alter it', () => {
    expect(
      integritySignature(
        { ...payment, amountInCents: 100 },
        'test_integrity_fakeSecret',
      ),
    ).not.toBe(integritySignature(payment, 'test_integrity_fakeSecret'));
  });
});

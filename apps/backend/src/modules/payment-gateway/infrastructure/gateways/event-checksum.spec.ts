import { eventChecksum, sameChecksum, valueAt } from './event-checksum';

describe('eventChecksum', () => {
  it('hashes the signed values, the timestamp and the secret with SHA-256', () => {
    // Computed apart with: printf '%s' '<values><timestamp><secret>' | shasum -a 256
    expect(
      eventChecksum(
        ['1234-1610641025-49201', 'APPROVED', 4490000],
        1530291411,
        'test_events_fakeSecret',
      ),
    ).toBe('50b23ac54a698485e5ef21d499e7ed00699c5807d445ab04bc88f511053c1648');
  });
});

describe('valueAt', () => {
  const data = { transaction: { id: 'x', amount: 5, meta: null } };

  it('follows a dotted path, and is undefined when a step is missing', () => {
    expect(valueAt(data, 'transaction.id')).toBe('x');
    expect(valueAt(data, 'transaction.amount')).toBe(5);
    expect(valueAt(data, 'transaction.missing')).toBeUndefined();
    expect(valueAt(data, 'transaction.meta.deep')).toBeUndefined();
  });
});

describe('sameChecksum', () => {
  it('ignores case and rejects different lengths', () => {
    expect(sameChecksum('abc123', 'ABC123')).toBe(true);
    expect(sameChecksum('abc123', 'abc124')).toBe(false);
    expect(sameChecksum('abc123', 'abc')).toBe(false);
  });
});

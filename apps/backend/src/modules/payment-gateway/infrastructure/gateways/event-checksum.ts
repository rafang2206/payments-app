import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * The value at a dotted path inside the event's `data`, e.g.
 * `transaction.status`; `undefined` if any step is missing.
 */
export function valueAt(data: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        node !== null && typeof node === 'object'
          ? (node as Record<string, unknown>)[key]
          : undefined,
      data,
    );
}

/**
 * The gateway's event checksum: SHA-256, in hex, of the values of the
 * signed properties in their order, then the timestamp, then the events
 * secret, concatenated without separators.
 */
export function eventChecksum(
  values: readonly (string | number)[],
  timestamp: number,
  eventsSecret: string,
): string {
  return createHash('sha256')
    .update(`${values.join('')}${timestamp}${eventsSecret}`)
    .digest('hex');
}

/** Compares two hex checksums in constant time, ignoring case. */
export function sameChecksum(expected: string, received: string): boolean {
  const a = Buffer.from(expected.toLowerCase());
  const b = Buffer.from(received.toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

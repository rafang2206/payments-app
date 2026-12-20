import type { ValueTransformer } from 'typeorm';

/**
 * Money is stored as `bigint` cents so that no total can overflow, but the
 * `pg` driver returns `bigint` as a string to avoid losing precision. Amounts
 * in this app stay far below `Number.MAX_SAFE_INTEGER` (about 90 billion COP),
 * so they are read back as numbers; anything larger is a corrupt row.
 */
export const bigintTransformer: ValueTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null): number | null => {
    if (value === null) {
      return null;
    }
    const amount = Number(value);
    if (!Number.isSafeInteger(amount)) {
      throw new RangeError(`Stored amount ${value} is not a safe integer`);
    }
    return amount;
  },
};

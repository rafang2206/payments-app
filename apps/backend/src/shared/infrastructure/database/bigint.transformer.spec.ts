import { bigintTransformer } from './bigint.transformer';

describe('bigintTransformer', () => {
  it('writes numbers as they are', () => {
    expect(bigintTransformer.to(27_280_000)).toBe(27_280_000);
  });

  it('reads the strings of the pg driver as numbers', () => {
    expect(bigintTransformer.from('27280000')).toBe(27_280_000);
  });

  it('keeps null', () => {
    expect(bigintTransformer.from(null)).toBeNull();
  });

  it('refuses amounts that a number cannot hold exactly', () => {
    expect(() => bigintTransformer.from('9007199254740993')).toThrow(
      RangeError,
    );
  });
});

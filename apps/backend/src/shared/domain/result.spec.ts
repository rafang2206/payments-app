import { combine, fail, fromPromise, ok, Result } from './result';

const double = (n: number) => n * 2;

describe('Result', () => {
  describe('ok', () => {
    it('is on the success track with its value', () => {
      const result = ok(5);

      expect(result.ok).toBe(true);
      expect(result).toMatchObject({ value: 5 });
    });

    it('applies map to its value', () => {
      expect(ok(5).map(double)).toEqual(ok(10));
    });

    it('ignores mapError', () => {
      const mapError = jest.fn();

      expect(ok(5).mapError(mapError)).toEqual(ok(5));
      expect(mapError).not.toHaveBeenCalled();
    });

    it('continues with the result of flatMap, whichever track it is on', () => {
      expect(ok(5).flatMap((n) => ok(double(n)))).toEqual(ok(10));
      expect(ok(5).flatMap(() => fail('too big'))).toEqual(fail('too big'));
    });

    it('continues with the result of flatMapAsync', async () => {
      await expect(
        ok(5).flatMapAsync((n) => Promise.resolve(ok(double(n)))),
      ).resolves.toEqual(ok(10));
    });

    it('runs the ok handler of match', () => {
      const fail = jest.fn();

      expect(ok(5).match({ ok: double, fail })).toBe(10);
      expect(fail).not.toHaveBeenCalled();
    });
  });

  describe('fail', () => {
    it('is on the failure track with its error', () => {
      const result = fail('boom');

      expect(result.ok).toBe(false);
      expect(result).toMatchObject({ error: 'boom' });
    });

    it('skips map and keeps the error', () => {
      const map = jest.fn();

      expect(fail<string, number>('boom').map(map)).toEqual(fail('boom'));
      expect(map).not.toHaveBeenCalled();
    });

    it('applies mapError to its error', () => {
      expect(fail('boom').mapError((e) => e.toUpperCase())).toEqual(
        fail('BOOM'),
      );
    });

    it('skips flatMap and flatMapAsync and keeps the error', async () => {
      const next = jest.fn();

      expect(fail('boom').flatMap(next)).toEqual(fail('boom'));
      await expect(fail('boom').flatMapAsync(next)).resolves.toEqual(
        fail('boom'),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('runs the fail handler of match', () => {
      const ok = jest.fn();

      expect(fail('boom').match({ ok, fail: (e) => `failed: ${e}` })).toBe(
        'failed: boom',
      );
      expect(ok).not.toHaveBeenCalled();
    });
  });

  describe('a chain of steps', () => {
    const parse = (input: string): Result<number, string> =>
      Number.isInteger(Number(input))
        ? ok(Number(input))
        : fail('NOT_A_NUMBER');
    const positive = (n: number): Result<number, string> =>
      n > 0 ? ok(n) : fail('NOT_POSITIVE');
    const run = (input: string) =>
      parse(input)
        .flatMap(positive)
        .map(double)
        .match({ ok: (n) => `ok ${n}`, fail: (e) => `fail ${e}` });

    it('reaches the end on the success track', () => {
      expect(run('4')).toBe('ok 8');
    });

    it('stops at the first failing step', () => {
      expect(run('x')).toBe('fail NOT_A_NUMBER');
      expect(run('-1')).toBe('fail NOT_POSITIVE');
    });
  });

  describe('combine', () => {
    it('succeeds with every value in order', () => {
      expect(combine([ok(1), ok('a'), ok(true)] as const)).toEqual(
        ok([1, 'a', true]),
      );
    });

    it('succeeds with an empty list', () => {
      expect(combine([])).toEqual(ok([]));
    });

    it('fails with the first error', () => {
      expect(combine([ok(1), fail('first'), fail('second')])).toEqual(
        fail('first'),
      );
    });
  });

  describe('fromPromise', () => {
    it('puts a resolved value on the success track', async () => {
      await expect(
        fromPromise(Promise.resolve(5), () => 'unused'),
      ).resolves.toEqual(ok(5));
    });

    it('turns a rejection into a failure', async () => {
      const toError = jest.fn(() => 'DATABASE_DOWN');
      const cause = new Error('connection refused');

      await expect(
        fromPromise(Promise.reject(cause), toError),
      ).resolves.toEqual(fail('DATABASE_DOWN'));
      expect(toError).toHaveBeenCalledWith(cause);
    });
  });
});

/**
 * Railway Oriented Programming: a computation either succeeds with a value
 * (the success track) or fails with an error (the failure track). Once on the
 * failure track, `map` and `flatMap` skip their functions and carry the error
 * through untouched, so a chain of steps reads top to bottom with no
 * `try`/`catch` and no `throw` for business errors.
 */
export type Result<T, E> = Ok<T, E> | Fail<T, E>;

interface ResultMethods<T, E> {
  /** Transforms the value of a success; a failure passes through. */
  map<U>(fn: (value: T) => U): Result<U, E>;
  /** Transforms the error of a failure; a success passes through. */
  mapError<F>(fn: (error: E) => F): Result<T, F>;
  /** Chains a step that can itself fail; a failure passes through. */
  flatMap<U, F>(fn: (value: T) => Result<U, F>): Result<U, E | F>;
  /** Chains an asynchronous step that can itself fail. */
  flatMapAsync<U, F>(
    fn: (value: T) => Promise<Result<U, F>>,
  ): Promise<Result<U, E | F>>;
  /** Leaves the railway: handles both tracks and returns a plain value. */
  match<R>(handlers: { ok: (value: T) => R; fail: (error: E) => R }): R;
}

export class Ok<T, E> implements ResultMethods<T, E> {
  readonly ok = true;

  constructor(readonly value: T) {}

  map<U>(fn: (value: T) => U): Result<U, E> {
    return new Ok(fn(this.value));
  }

  mapError<F>(): Result<T, F> {
    return new Ok(this.value);
  }

  flatMap<U, F>(fn: (value: T) => Result<U, F>): Result<U, E | F> {
    return fn(this.value);
  }

  flatMapAsync<U, F>(
    fn: (value: T) => Promise<Result<U, F>>,
  ): Promise<Result<U, E | F>> {
    return fn(this.value);
  }

  match<R>(handlers: { ok: (value: T) => R }): R {
    return handlers.ok(this.value);
  }
}

export class Fail<T, E> implements ResultMethods<T, E> {
  readonly ok = false;

  constructor(readonly error: E) {}

  map<U>(): Result<U, E> {
    return new Fail(this.error);
  }

  mapError<F>(fn: (error: E) => F): Result<T, F> {
    return new Fail(fn(this.error));
  }

  flatMap<U, F>(): Result<U, E | F> {
    return new Fail(this.error);
  }

  flatMapAsync<U, F>(): Promise<Result<U, E | F>> {
    return Promise.resolve(new Fail(this.error));
  }

  match<R>(handlers: { fail: (error: E) => R }): R {
    return handlers.fail(this.error);
  }
}

/** Puts a value on the success track. */
export function ok<T, E = never>(value: T): Result<T, E> {
  return new Ok(value);
}

/** Puts an error on the failure track. */
export function fail<E, T = never>(error: E): Result<T, E> {
  return new Fail(error);
}

type OkValues<R extends readonly Result<unknown, unknown>[]> = {
  [K in keyof R]: R[K] extends Result<infer T, unknown> ? T : never;
};

type FailErrors<R extends readonly Result<unknown, unknown>[]> =
  R[number] extends Result<unknown, infer E> ? E : never;

/**
 * Joins independent results, for example the validations of several fields:
 * succeeds with every value in order, or fails with the first error.
 */
export function combine<const R extends readonly Result<unknown, unknown>[]>(
  results: R,
): Result<OkValues<R>, FailErrors<R>> {
  const values: unknown[] = [];
  for (const result of results) {
    if (!result.ok) {
      return fail(result.error as FailErrors<R>);
    }
    values.push(result.value);
  }
  return ok(values as OkValues<R>);
}

/**
 * Runs a promise that may reject (an ORM query, an HTTP call) and turns a
 * rejection into a failure. Adapters use it at the edge of the hexagon so that
 * no exception from the outside world reaches the use cases.
 */
export async function fromPromise<T, E>(
  promise: Promise<T>,
  toError: (cause: unknown) => E,
): Promise<Result<T, E>> {
  try {
    return ok(await promise);
  } catch (cause) {
    return fail(toError(cause));
  }
}

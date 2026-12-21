/** Injection token of the `Clock` port. */
export const CLOCK = Symbol('Clock');

/** The current time, behind a port so that use cases stay deterministic. */
export interface Clock {
  now(): Date;
}

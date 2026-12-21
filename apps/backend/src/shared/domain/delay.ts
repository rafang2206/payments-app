/** Injection token of the `Delay` port. */
export const DELAY = Symbol('Delay');

/** Waits, so that use cases that poll can be tested without real time. */
export interface Delay {
  wait(ms: number): Promise<void>;
}

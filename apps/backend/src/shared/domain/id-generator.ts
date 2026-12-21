/** Injection token of the `IdGenerator` port. */
export const ID_GENERATOR = Symbol('IdGenerator');

/** Creates ids for new entities; the database never generates them. */
export interface IdGenerator {
  /** A new random UUID. */
  next(): string;
}

import { randomUUID } from 'node:crypto';
import { IdGenerator } from '../../domain/id-generator';

/** Version 4 UUIDs from the operating system's secure random source. */
export class RandomIdGenerator implements IdGenerator {
  next(): string {
    return randomUUID();
  }
}

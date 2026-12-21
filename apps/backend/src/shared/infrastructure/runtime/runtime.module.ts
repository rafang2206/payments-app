import { Global, Module } from '@nestjs/common';
import { CLOCK } from '../../domain/clock';
import { ID_GENERATOR } from '../../domain/id-generator';
import { RandomIdGenerator } from './random-id.generator';
import { SystemClock } from './system-clock';

/** The clock and the id generator, available to every context. */
@Global()
@Module({
  providers: [
    { provide: CLOCK, useClass: SystemClock },
    { provide: ID_GENERATOR, useClass: RandomIdGenerator },
  ],
  exports: [CLOCK, ID_GENERATOR],
})
export class RuntimeModule {}

import { Global, Module } from '@nestjs/common';
import { CLOCK } from '../../domain/clock';
import { DELAY } from '../../domain/delay';
import { ID_GENERATOR } from '../../domain/id-generator';
import { RandomIdGenerator } from './random-id.generator';
import { SystemClock } from './system-clock';
import { TimerDelay } from './timer-delay';

/** The clock, the id generator and the delay, available to every context. */
@Global()
@Module({
  providers: [
    { provide: CLOCK, useClass: SystemClock },
    { provide: ID_GENERATOR, useClass: RandomIdGenerator },
    { provide: DELAY, useClass: TimerDelay },
  ],
  exports: [CLOCK, ID_GENERATOR, DELAY],
})
export class RuntimeModule {}

import { Injectable } from '@nestjs/common';
import { Delay } from '../../domain/delay';

@Injectable()
export class TimerDelay implements Delay {
  wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

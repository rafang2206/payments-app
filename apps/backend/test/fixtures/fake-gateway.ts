import { validEnv } from './env';
import { jsonResponse } from './payment-gateway';

export type Answer = Response | { reject: unknown };

/**
 * Stands in for the gateway's HTTP API: every request goes through the real
 * adapter, and the answers are queued per endpoint.
 */
export class FakeGateway {
  readonly created: Record<string, unknown>[] = [];
  /** How many status reads the app made. */
  reads = 0;
  private readonly creates: Answer[] = [];
  private readonly readAnswers: Answer[] = [];

  answerCreate(...answers: Answer[]) {
    this.creates.push(...answers);
  }

  answerReads(...answers: Answer[]) {
    this.readAnswers.push(...answers);
  }

  reset() {
    this.created.length = 0;
    this.reads = 0;
    this.creates.length = 0;
    this.readAnswers.length = 0;
  }

  readonly fetch = (input: string | URL | Request, init?: RequestInit) => {
    const url = input as string;
    expect(url.startsWith(validEnv.PAYMENT_API_URL)).toBe(true);
    let queue = this.readAnswers;
    if (init?.method === 'POST') {
      queue = this.creates;
      this.created.push(
        JSON.parse(init.body as string) as Record<string, unknown>,
      );
    } else {
      this.reads += 1;
    }
    const answer =
      queue.shift() ?? jsonResponse(500, { error: { type: 'NO_ANSWER' } });
    return 'reject' in answer
      ? Promise.reject(answer.reject)
      : Promise.resolve(answer);
  };
}

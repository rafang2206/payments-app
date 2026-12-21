import { TimerDelay } from './timer-delay';

describe('TimerDelay', () => {
  afterEach(() => jest.useRealTimers());

  it('resolves after the given milliseconds', async () => {
    jest.useFakeTimers();
    const done = jest.fn();

    const waiting = new TimerDelay().wait(1500).then(done);
    await jest.advanceTimersByTimeAsync(1499);
    expect(done).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    await waiting;

    expect(done).toHaveBeenCalled();
  });
});

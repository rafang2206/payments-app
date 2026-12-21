import { provideUseCase } from './provide-use-case';

class Greeter {
  constructor(
    readonly name: string,
    readonly punctuation: string,
  ) {}
}

describe('provideUseCase', () => {
  it('builds the use case from the injected ports, in order', () => {
    const provider = provideUseCase(Greeter, ['NAME', 'PUNCTUATION']);

    expect(provider.provide).toBe(Greeter);
    expect(provider.inject).toEqual(['NAME', 'PUNCTUATION']);
    expect(provider.useFactory('Ana', '!')).toEqual(new Greeter('Ana', '!'));
  });
});

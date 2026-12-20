import { validEnv } from './fixtures/env';

// e2e tests boot the real AppModule, whose config validation needs a complete
// environment. Values already set in the shell take precedence.
for (const [key, value] of Object.entries(validEnv)) {
  process.env[key] ??= value;
}

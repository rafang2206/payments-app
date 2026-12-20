import type { Config } from 'jest';
import { pathsToModuleNameMapper } from 'ts-jest';
import ts from 'typescript';

// Path aliases (e.g. the ones added by `nest g library`) live in tsconfig.json,
// so they are read from there instead of being duplicated here.
const { config: tsconfig } = ts.readConfigFile(
  './tsconfig.json',
  ts.sys.readFile,
);
const paths = tsconfig?.compilerOptions?.paths ?? {};

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    // With isolatedModules, TypeScript emits `typeof X === 'function'` guards in
    // the decorator metadata of every injected constructor, which coverage then
    // reports as untested branches. Full type information avoids those guards
    // and also makes ts-jest type-check the tests.
    // TS151002 only warns that `nodenext` is untested by ts-jest without
    // isolatedModules; this package is CommonJS, so it compiles to CommonJS.
    '^.+\\.(t|j)s$': [
      'ts-jest',
      {
        tsconfig: { isolatedModules: false },
        diagnostics: { ignoreCodes: [151002] },
      },
    ],
  },
  moduleNameMapper: pathsToModuleNameMapper(paths, { prefix: '<rootDir>/' }),
  collectCoverageFrom: [
    'src/**/*.ts',
    // Bootstrap, the TypeORM CLI entry point, module wiring, migrations and
    // seeds have no logic to unit test.
    '!src/main.ts',
    '!src/shared/infrastructure/database/data-source.ts',
    '!src/**/*.module.ts',
    '!src/**/migrations/**',
    '!src/**/seeds/**',
  ],
  coverageDirectory: './coverage',
  coverageReporters: ['text', 'text-summary', 'lcov'],
  coverageThreshold: {
    global: { statements: 80, branches: 80, functions: 80, lines: 80 },
  },
  testEnvironment: 'node',
};

export default config;

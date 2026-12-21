// @ts-check

/**
 * Jest runs the app's TypeScript/JSX through Babel (types are stripped, not
 * checked: `pnpm typecheck` does that). The Babel config lives here, not in a
 * babel.config file, so it only applies to tests and never to the Vite build.
 *
 * @type {import('jest').Config}
 */
const config = {
  testEnvironment: '<rootDir>/test/jsdom-environment.cjs',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
  transform: {
    '^.+\\.(t|j)sx?$': [
      'babel-jest',
      {
        presets: [
          ['@babel/preset-env', { targets: { node: 'current' } }],
          ['@babel/preset-react', { runtime: 'automatic' }],
          '@babel/preset-typescript',
        ],
        // Vite exposes env vars as `import.meta.env`, which CommonJS cannot
        // parse; this rewrites it to `process.env` so tests can set values.
        plugins: ['babel-plugin-transform-vite-meta-env'],
      },
    ],
  },
  moduleNameMapper: {
    '^#/(.*)$': '<rootDir>/src/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.css$': '<rootDir>/test/style-stub.js',
    '\\.(svg|png|jpe?g|gif|webp|avif)$': '<rootDir>/test/file-stub.js',
  },
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    // Entry point, generated route tree and dev-only tooling have no logic to
    // unit test.
    '!src/main.tsx',
    '!src/routeTree.gen.ts',
    '!src/**/*.d.ts',
    '!src/shared/devtools/**',
  ],
  coverageDirectory: './coverage',
  coverageReporters: ['text', 'text-summary', 'lcov'],
  coverageThreshold: {
    global: { statements: 80, branches: 80, functions: 80, lines: 80 },
  },
}

export default config

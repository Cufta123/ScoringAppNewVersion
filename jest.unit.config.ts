/**
 * Jest configuration for unit tests.
 * Overrides the default config to skip the build-exists check,
 * so scoring/utility tests can run without a full Electron build.
 */
import type { Config } from 'jest';

const config: Config = {
  moduleDirectories: ['node_modules', 'release/app/node_modules', 'src'],
  moduleFileExtensions: ['js', 'jsx', 'ts', 'tsx', 'json'],
  moduleNameMapper: {
    '\\.(jpg|jpeg|png|gif|eot|otf|webp|svg|ttf|woff|woff2|mp4|webm|wav|mp3|m4a|aac|oga)$':
      '<rootDir>/src/__tests__/helpers/fileMock.js',
    '\\.(css|less|sass|scss)$': 'identity-obj-proxy',
    // The scoring library (packages/regatta-core), as the app imports it.
    '^regatta-core$': '<rootDir>/packages/regatta-core/src/index.ts',
    '^regatta-core/(.*)$': '<rootDir>/packages/regatta-core/$1',
  },
  // No build check: unit tests do not need a pre-built Electron bundle.
  setupFiles: ['<rootDir>/src/__tests__/helpers/jsdomGlobals.ts'],
  testEnvironment: 'node',
  testPathIgnorePatterns: [
    'release/app/dist',
    '<rootDir>/src/__tests__/fixtures/',
    '<rootDir>/src/__tests__/helpers/',
    // The template's whole-app render test needs a built bundle (test:full).
    '<rootDir>/src/__tests__/App.test.tsx',
    // Agent worktrees (.claude/worktrees) hold a second copy of the repo.
    '<rootDir>/.claude/',
    // Its own node:test suite (npm test in report-worker/).
    '<rootDir>/report-worker/',
  ],
  modulePathIgnorePatterns: ['<rootDir>/.claude/'],
  transform: {
    '\\.(ts|tsx|js|jsx)$': 'ts-jest',
  },
  // Every test under src/__tests__. This used to be a hand-kept list, and a
  // test missing from it silently never ran here (only under test:full).
  testMatch: [
    '**/src/__tests__/**/*.test.[jt]s?(x)',
    '<rootDir>/packages/*/test/**/*.test.ts',
  ],
};

export default config;

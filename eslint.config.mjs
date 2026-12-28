/**
 * ESLint (flat config). The recommended rules of each plugin, what this project
 * adds to them, and the borders between the app and regatta-core, which are the
 * part that must not be lost (AGENTS.md §1).
 */
import js from '@eslint/js';
import globals from 'globals';
import importX from 'eslint-plugin-import-x';
import jest from 'eslint-plugin-jest';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import prettier from 'eslint-plugin-prettier/recommended';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

// The SHRS 2026-1 / RRS 2025-2028 Appendix A rules live in
// packages/regatta-core and nowhere else (AGENTS.md §1, §5). These were the
// app's own copies of rules, removed when they moved into the library; they
// must not come back under their old paths.
const REMOVED_RULE_MODULES = {
  group: [
    // By file name, so a relative import from next door is caught too.
    '**/raceColumnEdit',
    '**/scoringPenalty',
    '**/statusPoints',
    '**/scoring/discards',
    '**/redress',
    '**/sailOrder',
    '**/fleetNames',
    '**/heatSizing',
    '**/points',
    '**/penaltyOrder',
    '**/raceSeeding',
  ],
  message:
    'That rule lives in packages/regatta-core: import it from "regatta-core" (AGENTS.md §1). The app must not implement SHRS / RRS scoring.',
};

// Names of the app's former rule copies: declaring one in src/ is a second
// copy of a rule the library already has.
const REIMPLEMENTED_RULES = [
  'applyRaceColumnEdit',
  'scoreRaceColumn',
  'getScoringPenaltyPoints',
  'deriveNonFinisherPoints',
  'getExcludedIndexes',
  'capExcludeCountForBoat',
  'getExcludeCount',
  'getExcludeCountForConfig',
  'getExcludeCountForProfile',
  'applyExclusions',
  'averageRedressPoints',
  'averageRacePoints',
  'averageSelectedRacePoints',
  'refreshSessionRdgAverages',
  'withRedressAverage',
  'rescoreEntry',
  'roundToTenthHalfUp',
  'compareNationalSail',
  'compareSeededRows',
  'orderBoatsByPenalty',
  'fleetRank',
  'fleetNameForIndex',
  'minimumHeatsForEntries',
  'getOddEvenMovementAdvisory',
].join('|');
const RULE_COPY_MESSAGE =
  'This rule is regatta-core\'s: import it from "regatta-core" instead of writing a copy (AGENTS.md §1).';

export default [
  {
    ignores: [
      '**/node_modules/',
      'release/',
      'out/',
      'coverage/',
      '.erb/',
      '.github/',
      '.claude/',
      'e2e-ui-tour*/',
      'test-results/',
      'packages/*/dist/',
      // A separate Cloudflare Worker with its own tests.
      'report-worker/',
    ],
  },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  react.configs.flat.recommended,
  react.configs.flat['jsx-runtime'],
  jsxA11y.flatConfigs.recommended,
  {
    files: ['**/*.{js,mjs,cjs,jsx,ts,tsx}'],
    languageOptions: {
      parser: tseslint.parser,
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      import: importX,
      'react-hooks': reactHooks,
    },
    // Named, not 'detect': the plugin's detection does not run on ESLint 10.
    settings: { react: { version: '19.3' } },
    rules: {
      // Names and types are the compiler's work (npm run typecheck).
      'no-undef': 'off',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrors: 'none',
        },
      ],
      '@typescript-eslint/no-shadow': 'error',
      'react/prop-types': 'off',

      'react/button-has-type': 'error',
      'react/jsx-no-constructed-context-values': 'error',
      'react/jsx-no-useless-fragment': 'error',
      'react/jsx-props-no-spreading': 'error',
      'react/no-array-index-key': 'error',
      'react/no-danger': 'warn',
      'react/no-unstable-nested-components': 'error',
      'react/self-closing-comp': 'error',
      'jsx-a11y/control-has-associated-label': [
        'error',
        {
          controlComponents: [],
          depth: 5,
          ignoreElements: [
            'audio',
            'canvas',
            'embed',
            'input',
            'textarea',
            'tr',
            'video',
          ],
        },
      ],
      'jsx-a11y/label-has-associated-control': [
        'error',
        { assert: 'both', depth: 25 },
      ],

      'import/first': 'error',
      'import/newline-after-import': 'error',
      'import/no-cycle': 'error',
      'import/no-duplicates': 'error',
      'import/no-mutable-exports': 'error',
      'import/no-self-import': 'error',
      'import/no-useless-path-segments': 'error',
      'import/order': [
        'error',
        { groups: [['builtin', 'external', 'internal']] },
      ],
      'import/prefer-default-export': 'error',

      'array-callback-return': ['error', { allowImplicit: true }],
      'consistent-return': 'error',
      'default-case': 'error',
      'default-param-last': 'error',
      'dot-notation': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'guard-for-in': 'error',
      'no-alert': 'warn',
      'no-bitwise': 'error',
      'no-console': 'warn',
      'no-constructor-return': 'error',
      'no-else-return': ['error', { allowElseIf: false }],
      'no-eval': 'error',
      'no-extend-native': 'error',
      'no-implied-eval': 'error',
      'no-lonely-if': 'error',
      'no-loop-func': 'error',
      'no-multi-assign': 'error',
      'no-nested-ternary': 'error',
      'no-new-func': 'error',
      // Only the name: filling in a sheet or a state passed in is how it is built.
      'no-param-reassign': 'error',
      'no-plusplus': ['error', { allowForLoopAfterthoughts: true }],
      'no-promise-executor-return': 'error',
      'no-return-assign': ['error', 'always'],
      'no-self-compare': 'error',
      'no-template-curly-in-string': 'error',
      'no-throw-literal': 'error',
      'no-unneeded-ternary': ['error', { defaultAssignment: false }],
      'no-unreachable-loop': 'error',
      'no-unused-expressions': 'error',
      // Function declarations are hoisted: using them above is safe.
      'no-use-before-define': ['error', { functions: false, classes: true }],
      'no-useless-concat': 'error',
      'no-useless-constructor': 'error',
      'no-useless-rename': 'error',
      'no-useless-return': 'error',
      'no-var': 'error',
      'object-shorthand': ['error', 'always', { avoidQuotes: true }],
      'one-var': ['error', 'never'],
      'operator-assignment': 'error',
      'prefer-const': ['error', { ignoreReadBeforeAssign: true }],
      'prefer-destructuring': [
        'error',
        {
          VariableDeclarator: { array: false, object: true },
          AssignmentExpression: { array: true, object: false },
        },
      ],
      'prefer-object-spread': 'error',
      'prefer-promise-reject-errors': 'error',
      'prefer-rest-params': 'error',
      'prefer-spread': 'error',
      'prefer-template': 'error',
      radix: 'error',
      yoda: 'error',
    },
  },
  {
    // packages/regatta-core is a standalone library: decisions in, results
    // out. It must not import the app, the database or any runtime. Its
    // command line, scripts and tests run on Node (next override).
    files: ['packages/regatta-core/**/*.ts'],
    ignores: [
      'packages/regatta-core/src/cli.ts',
      'packages/regatta-core/scripts/**',
      'packages/regatta-core/test/**',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/src/main/**',
                '**/src/renderer/**',
                '**/src/shared/**',
                '**/public/**',
              ],
              message: 'regatta-core stands alone; pass data in instead.',
            },
            {
              group: [
                'electron',
                'react',
                'react-dom',
                'better-sqlite3',
                'node:*',
                'fs',
                'path',
              ],
              message: 'regatta-core runs anywhere: no runtime APIs.',
            },
          ],
        },
      ],
    },
  },
  {
    // regatta-core's command line, scripts and tests may use Node, but
    // still not the app: the library is checked on its own.
    files: [
      'packages/regatta-core/src/cli.ts',
      'packages/regatta-core/scripts/**/*.ts',
      'packages/regatta-core/test/**/*.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/src/main/**',
                '**/src/renderer/**',
                '**/src/shared/**',
                '**/public/**',
              ],
              message: 'regatta-core stands alone; pass data in instead.',
            },
          ],
        },
      ],
    },
  },
  {
    // The app keeps storage, projection, the conversion of old records,
    // input checks, display and IPC; every scoring rule is regatta-core's.
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [REMOVED_RULE_MODULES] }],
      'no-restricted-syntax': [
        'error',
        // airbnb's own (this list replaces it for src/).
        {
          selector: 'ForInStatement',
          message:
            'for..in loops iterate over the entire prototype chain, which is virtually never what you want. Use Object.{keys,values,entries}, and iterate over the resulting array.',
        },
        {
          selector: 'ForOfStatement',
          message:
            'iterators/generators require regenerator-runtime, which is too heavyweight for this guide to allow them. Separately, loops should be avoided in favor of array iterations.',
        },
        {
          selector: 'LabeledStatement',
          message:
            'Labels are a form of GOTO; using them makes code confusing and hard to maintain and understand.',
        },
        {
          selector: 'WithStatement',
          message:
            '`with` is disallowed in strict mode because it makes code impossible to predict and optimize.',
        },
        {
          selector: `FunctionDeclaration[id.name=/^(${REIMPLEMENTED_RULES})$/]`,
          message: RULE_COPY_MESSAGE,
        },
        {
          selector: `VariableDeclarator[id.name=/^(${REIMPLEMENTED_RULES})$/]`,
          message: RULE_COPY_MESSAGE,
        },
      ],
    },
  },
  {
    // src/shared is plain TypeScript that the main process and the
    // renderer both run (the IPC contract, row types, input parsing), and
    // that a future results viewer can run too; the rules themselves are
    // regatta-core's. It must not reach into either side or into the database, UI or
    // Node APIs, or it stops being shareable.
    files: ['src/shared/**/*.{js,ts}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/main/**', '**/renderer/**', '**/public/**'],
              message:
                'src/shared must stay free of main-process and renderer code; pass data in instead.',
            },
            REMOVED_RULE_MODULES,
            {
              group: [
                'electron',
                'react',
                'react-dom',
                'better-sqlite3',
                'fs',
                'path',
                'node:*',
              ],
              message:
                'src/shared must run anywhere: no Electron, React, database or Node APIs.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/renderer/**', 'src/__tests__/**'],
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    ...jest.configs['flat/recommended'],
    files: ['src/__tests__/**', 'packages/*/test/**'],
    rules: {
      ...jest.configs['flat/recommended'].rules,
      'jest/no-export': 'off',
      'jest/no-conditional-expect': 'off',
      // Shared checks named expect* / waitFor* assert inside (expect()).
      'jest/expect-expect': [
        'warn',
        { assertFunctionNames: ['expect', 'expect*', 'waitFor*'] },
      ],
    },
  },
  {
    // Tests export helpers, load modules late, step through random numbers
    // with bit operations, and drive the app one step after the other.
    files: ['src/__tests__/**', 'packages/*/test/**', 'e2e/**'],
    rules: {
      'no-bitwise': 'off',
      'no-loop-func': 'off',
      'no-nested-ternary': 'off',
      'no-plusplus': 'off',
      'no-restricted-syntax': 'off',
      'react/display-name': 'off',
      'react/jsx-props-no-spreading': 'off',
    },
  },
  // Last: the layout is Prettier's.
  prettier,
];

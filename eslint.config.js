// ESLint flat config. Encodes docs/01-architecture/dependency-rules.md and docs/03-standards/hot-path-rules.md.
// Rules are verified by tests/architecture/lint-rules.test.ts, so weakening one fails the test suite.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import { defineConfig } from 'eslint/config';

// ---------------------------------------------------------------------------------------------------------------
// Dependency rules (import boundaries). Regex matches relative imports that climb into a forbidden top-level folder.
// The authoritative check is tests/architecture/dependency-rules.test.ts, which resolves real paths.
// ---------------------------------------------------------------------------------------------------------------
const LAYERS = ['core', 'adapters', 'render', 'app', 'ui', 'data', 'composition'];

/** @param {string[]} forbidden */
function boundary(forbidden) {
  return {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            regex: `^(\\.\\./)+(${forbidden.join('|')})(/|$)`,
            message:
              'Import crosses a forbidden layer boundary. See docs/01-architecture/dependency-rules.md.',
          },
        ],
      },
    ],
  };
}

/** Allowed imports per layer (row of the matrix). */
const ALLOWED = {
  core: ['core'],
  adapters: ['core', 'adapters'],
  render: ['core', 'render'],
  app: ['core', 'app'],
  ui: ['core', 'app', 'ui'],
  data: ['core', 'data'],
};

const boundaryConfigs = Object.entries(ALLOWED).map(([layer, allowed]) => ({
  files: [`src/${layer}/**/*.ts`],
  rules: boundary(LAYERS.filter((l) => !allowed.includes(l))),
}));

// ---------------------------------------------------------------------------------------------------------------
// One loop total (brief P8): timers and rAF only in src/app/loop, composition, and main.ts.
// ---------------------------------------------------------------------------------------------------------------
const TIMER_GLOBALS = ['setTimeout', 'setInterval', 'setImmediate', 'requestAnimationFrame'].map((name) => ({
  name,
  message: 'One loop total: only src/app/loop may schedule frames or timers (hot-path-rules, brief P8).',
}));
const TIMER_PROPERTIES = ['setTimeout', 'setInterval', 'requestAnimationFrame'].flatMap((property) =>
  ['window', 'globalThis', 'self'].map((object) => ({
    object,
    property,
    message: 'One loop total: only src/app/loop may schedule frames or timers.',
  })),
);

// ---------------------------------------------------------------------------------------------------------------
// Core purity: no browser globals, no wall clock, no Math.random.
// ---------------------------------------------------------------------------------------------------------------
const CORE_FORBIDDEN_GLOBALS = [
  'window',
  'document',
  'navigator',
  'location',
  'localStorage',
  'sessionStorage',
  'performance',
  'Date',
  'fetch',
  'crypto',
  'cancelAnimationFrame',
].map((name) => ({ name, message: 'src/core is pure: no DOM, browser APIs, or wall clock. Inject a port.' }));

// ---------------------------------------------------------------------------------------------------------------
// Hot-path rules (files named *.hot.ts). H1..H8 in docs/03-standards/hot-path-rules.md.
// ---------------------------------------------------------------------------------------------------------------
const ALLOCATING_METHODS =
  'map|filter|forEach|reduce|reduceRight|some|every|find|findIndex|findLast|findLastIndex|flatMap|flat|slice|subarray|concat|splice|sort|toSorted|toSpliced|toReversed|from|of';
const IN_FUNCTION_BODY = ['MethodDefinition[kind!="constructor"]', 'FunctionDeclaration'];
const hot = (selector, message) => ({ selector, message: `[hot-path] ${message}` });
const HOT_PATH_SYNTAX = [
  hot(
    `CallExpression[callee.type="MemberExpression"][callee.property.name=/^(${ALLOCATING_METHODS})$/]`,
    'H1: allocating/callback array method. Use an indexed for loop over pre-allocated buffers.',
  ),
  hot('SpreadElement', 'H2: spread allocates. Copy explicitly into a pre-allocated buffer.'),
  hot('RestElement', 'H2: rest parameters/elements allocate an array.'),
  hot('ArrowFunctionExpression', 'H3: closures are not allowed in hot-path files.'),
  hot(
    'FunctionExpression:not(MethodDefinition > FunctionExpression)',
    'H3: function expressions (closures) are not allowed.',
  ),
  hot('TemplateLiteral', 'H4: template strings allocate. Use numeric ids; build strings outside hot paths.'),
  hot('ForOfStatement', 'H5: for...of uses the iterator protocol (allocates). Use an indexed for loop.'),
  hot('ForInStatement', 'H5: for...in is slow and allocates. Use an indexed for loop.'),
  ...IN_FUNCTION_BODY.flatMap((scope) => [
    hot(
      `${scope} NewExpression:not(ThrowStatement > NewExpression)`,
      'H6: `new` inside a function body. Pre-allocate in the constructor or at module scope.',
    ),
    hot(`${scope} ObjectExpression`, 'H6: object literal inside a function body. Pre-allocate and reuse.'),
    hot(`${scope} ArrayExpression`, 'H6: array literal inside a function body. Pre-allocate and reuse.'),
  ]),
  hot('UnaryExpression[operator="delete"]', 'H8: delete changes hidden classes. Use a sentinel value.'),
];

// ---------------------------------------------------------------------------------------------------------------
// Ports contain type declarations only.
// ---------------------------------------------------------------------------------------------------------------
const PORTS_TYPES_ONLY = [
  'ClassDeclaration',
  'FunctionDeclaration',
  'VariableDeclaration',
  'TSEnumDeclaration',
  'ExportDefaultDeclaration',
].map((selector) => ({
  selector: `Program > ${selector}, ExportNamedDeclaration > ${selector}`,
  message: 'src/core/ports holds interfaces and types only (dependency-rules.md).',
}));

export default defineConfig(
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'bench/results/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-exports': ['error', { restrictDefaultExports: { direct: true } }],
    },
  },
  // Timers: everywhere in src except the loop, composition root, and entry point.
  {
    files: ['src/**/*.ts'],
    ignores: ['src/app/loop/**', 'src/composition/**', 'src/main.ts'],
    rules: {
      'no-restricted-globals': ['error', ...TIMER_GLOBALS],
      'no-restricted-properties': ['error', ...TIMER_PROPERTIES],
    },
  },
  ...boundaryConfigs,
  // Core purity (overrides the timer-only config for core with a superset).
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', ...TIMER_GLOBALS, ...CORE_FORBIDDEN_GLOBALS],
      'no-restricted-properties': [
        'error',
        ...TIMER_PROPERTIES,
        { object: 'Math', property: 'random', message: 'Use the injected seeded Rng (SIM-11).' },
      ],
    },
  },
  {
    files: ['src/core/ports/**/*.ts'],
    rules: { 'no-restricted-syntax': ['error', ...PORTS_TYPES_ONLY] },
  },
  {
    files: ['src/**/*.hot.ts'],
    rules: { 'no-restricted-syntax': ['error', ...HOT_PATH_SYNTAX] },
  },
  // Node scripts (dev tooling, benchmark runner): Node globals.
  {
    files: ['scripts/**/*.mjs', 'bench/**/*.mjs'],
    languageOptions: {
      globals: { process: 'readonly', console: 'readonly', URL: 'readonly' },
    },
  },
  // Config files and tests may use default exports where tools require them.
  {
    files: ['*.config.ts', '*.config.js', 'eslint.config.js'],
    rules: { 'no-restricted-exports': 'off' },
  },
  prettier,
);

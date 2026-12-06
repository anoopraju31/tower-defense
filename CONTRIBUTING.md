# Contributing

## Setup

Requires Node 20+ (developed on Node 24).

```
npm install
npm run dev
```

## Before you push

```
npm run check
```

This runs Prettier (check), ESLint, the TypeScript compiler (app and core-only), Vitest, and the production build.

## How work is organized

- Work happens in **steps** (`docs/04-process/roadmap.md`). One step = one PR, titled with its step ID.
- Specs come first: `docs/02-specs/_TEMPLATE.md`. Code comments and tests reference spec IDs.
- Follow `docs/03-standards/` (conventions, hot-path rules, testing, definition of done, git/PR conventions).
- Use the PR template; it includes the review checklist.

## Adding an optimization

1. Keep the baseline. Add the optimized implementation as a new flag value (`src/composition/flag-definitions.ts`).
2. Make it pass the port's contract tests.
3. Measure before/after with the harness (PERF-03), three runs each.
4. Add a NUMBERS.md row and an optimization record.

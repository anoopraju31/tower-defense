# Coding conventions

## Language and compiler

- TypeScript `strict`, plus `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`,
  `verbatimModuleSyntax`. Type-only imports use `import type`.
- No `any`. Use `unknown` at trust boundaries (URL params, config) and narrow with validation.
- No non-null assertion (`!`) except on DOM lookups in the composition root, where a missing node is a fatal bug.
- No default exports. Named exports keep grep and refactors reliable.
- Enums: use `as const` objects or string-literal unions; numeric codes for hot-path data (`EnemyKind = 0 | 1 | ...`).

## Naming

| Thing                      | Style                     | Example                                   |
| -------------------------- | ------------------------- | ----------------------------------------- |
| Files                      | kebab-case                | `spatial-index.ts`, `uniform-grid.hot.ts` |
| Hot-path files             | `*.hot.ts` suffix         | `enemy-movement.hot.ts`                   |
| Types, interfaces, classes | PascalCase, no `I` prefix | `SpatialIndex`, `UniformGridIndex`        |
| Functions, variables       | camelCase                 | `queryCircle`                             |
| Constants                  | UPPER_SNAKE               | `SIM_DT`, `MAX_STEPS_PER_FRAME`           |
| Spec references            | `Spec: <ID> §<section>`   | `// Spec: SIM-01 §Invariants 3`           |

## Structure

- One concept per file. A file over ~300 lines is a review smell.
- Ports in `src/core/ports` contain types only (lint-enforced).
- Units in names when ambiguous: `rangeWorld`, `cooldownTicks`, `elapsedMs`. Gameplay time is in **ticks**; only the loop
  and metrics use milliseconds.
- Prefer plain functions and data. Classes for things with lifecycle (stores, adapters, loop).

## Comments

- Explain **why**, not what. Link the spec section instead of restating it.
- Every deliberate naive choice in the baseline gets `// BASELINE: <reason>; optimized in step 6.x` so reviewers can tell
  intentional naivety from accidents.

## Formatting

Prettier (`.prettierrc`): 2 spaces, single quotes, trailing commas, width 110. Never hand-format; run `npm run format`.

## Errors

- Programmer errors (broken invariants) throw.
- Player errors (cannot afford, invalid tile) are returned as `CommandResult` values, never thrown.
- Config errors are collected by validation at load and reported together.

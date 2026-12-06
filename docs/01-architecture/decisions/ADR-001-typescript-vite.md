# ADR-001: TypeScript (strict) + Vite, no game framework

- **Status:** Accepted
- **Date:** 2026-12-06
- **Related specs:** —

## Context

The work is graded mostly on performance engineering and on clear explanations. Reviewers must be able to see and
measure every cost. The build must produce a static site with no external services.

## Options considered

| Option                       | Pros                                                                            | Cons                                                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Phaser / PixiJS              | Fast start, batching built in                                                   | Hides the render and update costs we must show and optimize; the "naive then optimized" story collapses into framework settings |
| Plain JS                     | No build                                                                        | No types for typed-array layouts, IDs, and config schemas; refactors are riskier                                                |
| **TypeScript strict + Vite** | Types for contracts and data; instant dev server; static build; minimal runtime | We write the loop, renderer, and input ourselves                                                                                |

## Decision

TypeScript with `strict` and extra checks (`noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnused*`,
`verbatimModuleSyntax`), built with Vite, tested with Vitest, linted with ESLint (typescript-eslint) and formatted with
Prettier. No runtime dependencies.

## Consequences

- Positive: every hot path is our code, so every optimization is visible and attributable. Static deploy (`vite build`).
- Negative: more code to write (loop, renderers, input, UI).
- Revisit if: never for this project; a framework would undermine the brief's grading.

## Verification

`npm run build` produces `dist/` that runs from any static host; `package.json` has zero `dependencies`.

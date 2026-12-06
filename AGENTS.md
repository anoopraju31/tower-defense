# AGENTS.md

Instructions for any agent (human or AI) working in this repository.

## Reading order

1. `docs/00-brief/glossary.md`: the vocabulary. Use these terms exactly.
2. `docs/01-architecture/overview.md`, then `dependency-rules.md` and `ports-and-adapters.md`.
3. The specs for your step (`docs/02-specs/**`, IDs listed in `docs/04-process/roadmap.md` and `requirements-matrix.md`).
4. `docs/03-standards/` (`hot-path-rules.md` and `definition-of-done.md` at minimum).

## If a spec and a request conflict

**Stop and update the spec first.** Record the change in `docs/04-process/change-log.md`, then write code. Code never
silently diverges from a spec.

## Hard constraints

- One loop total: a single `requestAnimationFrame` loop in `src/app/loop`. No per-entity timers, intervals, or animation loops.
- The simulation core (`src/core`) is pure: no DOM, no canvas, no wall clock, no `Math.random`. Use the injected `Rng`;
  time is ticks.
- The core never imports `app`, `render`, `ui`, `adapters`, `data`, or `composition`. Only `src/composition` wires concrete classes.
- Player actions are Commands through the CommandBus; the UI never mutates the world. The core emits Events.
- Phase 6+: no allocation in hot paths (`*.hot.ts`): no `map/filter/forEach/reduce`, spread, closures, template strings,
  or new objects per entity per tick.
- Optimizations never delete the baseline. Every optimization is a flag value; the baseline value stays selectable.
- Never fabricate benchmark numbers. If you cannot run the browser benchmark, write "pending measurement".
- Do not claim a requirement is met without a test or measurement that shows it.
- Ask before adding any dependency beyond Vite, TypeScript, Vitest, ESLint/Prettier (incl. @eslint/js, typescript-eslint,
  eslint-config-prettier), and Playwright.

## Working protocol

1. Start of step: state the step ID, specs, and acceptance criteria (`docs/04-process/step-template.md`).
2. Implement only that step.
3. Add the tests the phase requires.
4. Run `npm run check` (format, lint, typecheck, test, build) and fix failures.
5. Update `requirements-matrix.md`, `change-log.md`, and any spec you deviated from.
6. Report: what changed, tests and results, measured benchmark deltas, spec changes, open questions.
7. At a phase gate: stop and wait for human review.

## Commands

```
npm install
npm run dev         # Vite dev server
npm run check       # everything CI runs
npm test            # Vitest
npm run lint        # ESLint (architecture + hot-path rules)
npm run typecheck   # app + core-only (no DOM lib)
npm run build       # static build to dist/
```

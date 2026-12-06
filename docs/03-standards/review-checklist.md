# Review checklist

Copy into the PR description (it is in `.github/pull_request_template.md`) and tick honestly.

## Scope

- [ ] PR title starts with the step ID (`1.5: BruteForceIndex`).
- [ ] Implements only that step. No unrelated refactors.
- [ ] Specs referenced; spec updated in the same change if code deviates, with a `change-log.md` entry.

## Architecture

- [ ] No new import violates `dependency-rules.md` (`npm test` passes the architecture tests).
- [ ] Core has no DOM, wall clock, or `Math.random`.
- [ ] Player actions go through commands; UI does not mutate the world.
- [ ] New adapters are registered behind a flag; the baseline value still exists and still works.

## Performance

- [ ] Hot-path code is in `*.hot.ts` (Phase 6+) and passes lint.
- [ ] No per-entity timers, intervals, or animation loops.
- [ ] Numbers in the PR or NUMBERS.md come from harness output, with machine/browser noted. No estimates presented as measurements.

## Correctness

- [ ] Tests added for the spec's invariants and edge cases.
- [ ] Determinism preserved (seeded RNG, tick-based time).
- [ ] `npm run check` passes locally.

## Docs

- [ ] `requirements-matrix.md` status updated.
- [ ] Optimization steps: optimization record written, NUMBERS.md row added.

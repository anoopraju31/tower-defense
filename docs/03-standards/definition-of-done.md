# Definition of done

## A step is done when

1. Its spec(s) exist and match the code (or were updated, with a `change-log.md` entry).
2. `npm run check` passes: format, lint, typecheck (app + core-only), tests, build.
3. Tests cover the spec's invariants and listed edge cases.
4. `requirements-matrix.md` reflects the new status, with evidence links.
5. The step report lists: what changed, tests run and results, measured benchmark deltas (or "none"), spec changes,
   open questions.
6. Commits are titled with the step ID.

## An optimization step (Phase 6) is additionally done when

1. The optimized implementation is behind a flag, and the baseline is still selectable and still passes its tests.
2. The contract test suite passes for both implementations.
3. Before/after numbers come from the harness (PERF-03), three runs each, with machine/browser info.
4. A NUMBERS.md row and an optimization record (`docs/04-process/optimization-record-template.md`) exist.
5. The flag can be toggled live from the debug panel without reload.

## A phase is done when

The phase gate in `docs/04-process/roadmap.md` is met, summarized against its criteria, and reviewed by the human.

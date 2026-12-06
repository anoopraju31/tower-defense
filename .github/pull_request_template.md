## Step

<!-- e.g. 1.5: BruteForceIndex -->

**Step:**
**Specs:**

## Acceptance criteria

- [ ]

## What changed

-

## Tests run

```
npm run check
# paste summary
```

## Benchmark delta

<!-- Paste harness output. "none" or "pending measurement" are valid answers. Never estimate. -->

## Spec changes

<!-- IDs updated + change-log entry, or "none" -->

## Open questions

## Review checklist

### Scope

- [ ] Title starts with the step ID; implements only that step.
- [ ] Specs referenced; deviations recorded in the spec and `change-log.md`.

### Architecture

- [ ] Imports respect `dependency-rules.md` (architecture tests pass).
- [ ] Core has no DOM, wall clock, or `Math.random`.
- [ ] Player actions go through commands; UI does not mutate the world.
- [ ] New adapters behind a flag; baseline still exists and works.

### Performance

- [ ] Hot-path code in `*.hot.ts` (Phase 6+), passes lint.
- [ ] No per-entity timers or animation loops.
- [ ] Every number is from harness output, with machine/browser noted.

### Correctness

- [ ] Tests for invariants and edge cases; determinism preserved.
- [ ] `npm run check` passes.

### Docs

- [ ] `requirements-matrix.md` updated.
- [ ] Optimization: record written and NUMBERS.md row added.

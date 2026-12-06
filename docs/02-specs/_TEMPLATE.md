# <ID>: <Title>

> Copy this file to `docs/02-specs/<area>/<ID>-<slug>.md`. Keep the ID stable forever; reference it from code comments
> (`// Spec: SIM-05 §Invariants`), tests (`describe('SIM-05 ...')`), and PR titles.

- **ID:** <AREA-NN>
- **Status:** Draft | Accepted | Implemented | Superseded
- **Implements requirements:** F#, P#, Q# (from `docs/00-brief/requirements-matrix.md`)
- **Built in step(s):** x.y
- **Related:** ADR-00N, other spec IDs

## Purpose

One paragraph: what this part of the system is for and why it exists.

## Contract

The public interface: types, function signatures, inputs, outputs, side effects, ownership of memory (who allocates,
who may keep references). Name the port/file in `src/`.

## Invariants

Numbered statements that are always true. Each one should be testable.

1. ...

## Edge cases

| Case | Expected behavior |
| ---- | ----------------- |
|      |                   |

## Performance budget

Cost targets at the stress scenario (5,000 enemies, 100 towers, 1,000 projectiles), as ms per tick or per frame, and
allocation policy (baseline: allowed; Phase 6+: zero per tick). Write "n/a" if not on a hot path.

## Tests

| Test | Kind (unit / headless scenario / contract / benchmark) | File |
| ---- | ------------------------------------------------------ | ---- |
|      |                                                        |      |

## Open questions

- ...

# SIM-05: Spatial index

- **ID:** SIM-05
- **Status:** Accepted (brute force); grid in step 6.2
- **Implements requirements:** F5, P1, P6
- **Built in step(s):** 1.5 (BruteForceIndex), 6.2 (UniformGridIndex)
- **Related:** ADR-004, SIM-06, RND-05, `ports/spatial-index.ts`

## Purpose

Answer "which enemies are within this circle / rectangle" for targeting, splash, and culling.

## Contract

Port: `src/core/ports/spatial-index.ts` (see its doc comment for the full contract: exact matches, caller-owned output,
returns total match count, truncation when `result > out.length`).

Baseline adapter: `BruteForceIndex` (`src/adapters/spatial/brute-force-index.ts`), `kind = 'brute'`.

- `rebuild` stores references to the arrays and `count` (O(1)).
- `queryCircle` / `queryRect` test every point (O(n)); `pointsTested += count` per query.

Rebuild system: `SpatialIndexRebuildSystem` copies alive enemies' `(id, x, y)` into scratch typed arrays owned by the
system (grown by doubling when needed — `// BASELINE` allocation) and calls `world.spatial.rebuild`.

## Invariants

1. Results are a set: no duplicates; exactly the points satisfying the predicate (boundary inclusive).
2. All adapters return the same set for the same rebuild + query (contract test with seeded random data).
3. `out` is never written beyond `out.length`.
4. `pointsTested` resets to 0 on `rebuild`.
5. Dead enemies (`alive === false`) are not inserted.

## Edge cases

| Case                        | Expected behavior                                                         |
| --------------------------- | ------------------------------------------------------------------------- |
| `count = 0`                 | every query returns 0                                                     |
| radius 0                    | matches points exactly at the center                                      |
| `out.length = 0`            | returns total count, writes nothing                                       |
| negative / huge coordinates | handled (no grid bounds in brute force; grid clamps to its extent in 6.2) |

## Performance budget

Brute force: 100 towers × 5,000 enemies = 500k point tests per tick (the baseline cost the grid removes).
Grid target (6.2): rebuild < 0.3 ms, all targeting queries < 1 ms per tick at the stress scenario.

## Tests

| Test                                                                                   | Kind                     | File                                             |
| -------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------ |
| set equality vs a reference filter over 200 random queries, boundary cases, truncation | contract (every adapter) | `tests/contracts/spatial-index.contract.test.ts` |
| rebuild system skips dead enemies                                                      | unit                     | `tests/core/spatial-index-rebuild.test.ts`       |

## Open questions

- None.

# SIM-06: Targeting

- **ID:** SIM-06
- **Status:** Accepted (every-tick baseline); staggered retargeting in step 6.3
- **Implements requirements:** F5
- **Built in step(s):** 1.6, 6.3
- **Related:** SIM-05, SIM-07, `ports/targeting.ts`

## Purpose

Each tower picks one enemy in range according to its player-chosen `TargetingMode`.

## Contract

Strategies (`src/core/targeting/strategies.ts`), one stateless object per mode, chosen per tower (batch level):

| Mode        | Picks                                | Column            |
| ----------- | ------------------------------------ | ----------------- |
| `first`     | least distance remaining to the base | `remaining` (min) |
| `last`      | most distance remaining              | `remaining` (max) |
| `strongest` | highest current hp                   | `hp` (max)        |
| `closest`   | nearest to the tower                 | `dist2` (min)     |

Ties go to the lowest `EntityId`. `pick` returns a candidate index or -1.

> **Port change (step 1.6):** `TargetCandidates.progress` was replaced by `remaining` (= path length − progress).
> With several paths of different lengths, "progress" does not mean "closest to the base"; "remaining" does.
> Logged in `change-log.md`.

`TowerTargetingSystem` (baseline, flag `targeting=every-tick`), every tick for every tower:

1. `n = world.spatial.queryCircle(tower.x, tower.y, tower.range, scratchIds)`; grow `scratchIds` and retry once if
   `n > scratchIds.length` (`// BASELINE` allocation).
2. For each candidate id: look up the enemy (`enemies.get(id)`), skip if dead, fill `remaining`, `hp`, `dist2`.
3. `tower.targetId = idx >= 0 ? ids[idx] : NO_ENTITY`.

## Invariants

1. A tower's target, if set, was alive and within range at targeting time this tick.
2. Same world state → same targets (determinism; no dependence on index iteration order, thanks to the id tie-break).
3. A tower with no enemies in range has `targetId === -1`.

## Edge cases

| Case                            | Expected behavior                                                   |
| ------------------------------- | ------------------------------------------------------------------- |
| Enemy exactly at range boundary | in range (inclusive)                                                |
| Two enemies with identical key  | lower id chosen                                                     |
| Target dies later this tick     | projectiles already fired keep flying (SIM-07); next tick retargets |
| Mode changed via command        | takes effect on the next targeting pass                             |

## Performance budget

Baseline: O(T × E) through brute-force queries. Target after 6.2 + 6.3: < 1 ms per tick at the stress scenario.

## Tests

| Test                                                                                  | Kind | File                           |
| ------------------------------------------------------------------------------------- | ---- | ------------------------------ |
| each strategy, ties, empty                                                            | unit | `tests/core/targeting.test.ts` |
| system: picks per mode, ignores out-of-range and dead, multiple paths use `remaining` | unit | same                           |

## Open questions

- None.

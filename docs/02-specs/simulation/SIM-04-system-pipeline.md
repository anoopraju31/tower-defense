# SIM-04: System pipeline

- **ID:** SIM-04
- **Status:** Accepted
- **Implements requirements:** F5, F6, P7
- **Built in step(s):** 1.2 (pipeline), 1.4–1.7 (systems)
- **Related:** SIM-01, SIM-11, ADR-006

## Purpose

Advance the world by one tick by running systems in a fixed, documented order, with optional per-system timing.

## Contract

`src/core/systems/pipeline.ts`

```ts
new Pipeline(systems: System[], metrics: Metrics)   // throws if order violates SYSTEM_ORDER
tick(world: World): void                            // runs each system with SIM_DT, then world.tick++
```

`src/core/simulation.ts` (the core's facade)

```ts
new Simulation(world, pipeline)
submit(command): CommandResult      // validate + enqueue (APP-02)
step(): void                        // apply queued commands, then pipeline.tick(world). No-op unless status === 'playing'.
readonly log: readonly LoggedCommand[]
```

### Canonical order (`SYSTEM_ORDER`, ids in `src/core/systems/system-ids.ts`)

| Id  | System              | Phase 1 behavior                                                              |
| --- | ------------------- | ----------------------------------------------------------------------------- |
| 0   | WaveSpawner         | Spawns scheduled enemies whose tick has come (SIM-09 extends to waves in 3.5) |
| 1   | EnemyMovement       | prev ← pos; progress += speed·dt; position from path; leaks (SIM-07)          |
| 2   | SpatialIndexRebuild | Rebuilds `world.spatial` from alive enemies                                   |
| 3   | TowerTargeting      | Chooses targets (SIM-06)                                                      |
| 4   | TowerFiring         | Cooldowns, spawn projectiles (SIM-07)                                         |
| 5   | ProjectileMovement  | Homing move + collision + damage + kills (SIM-07)                             |
| 6   | StatusEffects       | Added in 3.4                                                                  |
| 7   | Cleanup             | Removes entities with `alive === false`                                       |

A pipeline may contain a subset of systems (for example, before StatusEffects exists), but always in this relative order.

## Invariants

1. Systems run in `SYSTEM_ORDER`; the order is validated at construction.
2. `world.tick` increments by exactly 1 per `tick()`.
3. Commands are applied only between ticks (in `Simulation.step`, before the pipeline), never mid-pipeline.
4. After Cleanup, no store contains an entity with `alive === false`.
5. `metrics.systemBegin(id)`/`systemEnd(id)` bracket each system exactly once per tick.
6. Spatial queries in TowerTargeting/Firing see positions from this tick's EnemyMovement.

## Edge cases

| Case                                 | Expected behavior                                                 |
| ------------------------------------ | ----------------------------------------------------------------- |
| Duplicate system                     | constructor throws                                                |
| Out-of-order systems                 | constructor throws                                                |
| `step()` when status is `lost`/`won` | does nothing (world frozen; commands rejected with `not-playing`) |

## Performance budget

Pipeline overhead (excluding systems) < 0.01 ms per tick. Per-system budgets are in PERF-01.

## Tests

| Test                                                 | Kind     | File                                       |
| ---------------------------------------------------- | -------- | ------------------------------------------ |
| order validation, tick increment, metrics bracketing | unit     | `tests/core/pipeline.test.ts`              |
| frozen after game over                               | scenario | `tests/scenarios/phase1-scenarios.test.ts` |

## Open questions

- None.

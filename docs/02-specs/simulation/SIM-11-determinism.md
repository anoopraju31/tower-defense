# SIM-11: Determinism

- **ID:** SIM-11
- **Status:** Accepted
- **Implements requirements:** P7, and reproducible benchmarks (PERF-03)
- **Built in step(s):** 1.1, 1.2, 1.8 (replay), 8.2 (refresh-rate verification in browser)
- **Related:** ADR-002, ADR-006

## Purpose

The same seed and the same command log produce the same game on any machine and at any refresh rate.

## Contract

- **Rng:** `Mulberry32Rng` (`src/adapters/rng/mulberry32.ts`): 32-bit state, integer math (`Math.imul`), `next()` in
  [0, 1) with 2^-32 resolution. `getState/setState` round-trip exactly. Seed `s` → state `s >>> 0`.
- **Time:** systems read only `SIM_DT` and `world.tick`. No wall clock in the core (lint + core-only tsconfig).
- **Order:** systems iterate stores in dense order; strategies break ties by id; command application is FIFO at tick
  boundaries.
- **Hash:** `hashWorld(world): number` (`src/core/world/world-hash.ts`), FNV-1a 32-bit over tick, status, economy,
  and every entity's numeric fields in dense order (floats hashed by their exact 64-bit bit pattern).
- **Replay:** `Simulation.log` lists `{ tick, command }` for every applied command. Replaying the log on a fresh world
  with the same seed (each command submitted just before its tick) reproduces the same hash.

## Invariants

1. Two worlds created with the same options and stepped with the same commands at the same ticks have equal hashes
   at every tick.
2. Driving the same scenario through `GameLoop` at 60, 120, or 144 Hz yields the same hash after the same simulated
   duration.
3. Changing the seed changes the outcome where randomness is used (spawn path choice).

## Edge cases

| Case                   | Expected behavior                                                     |
| ---------------------- | --------------------------------------------------------------------- |
| Speed changes mid-game | same tick sequence, just faster; hash identical at equal tick numbers |
| Step cap drops time    | fewer ticks have run, but the hash at tick N is unaffected            |

## Performance budget

`hashWorld` is a test/diagnostic tool, not called per tick in production.

## Tests

| Test                                                         | Kind     | File                                  |
| ------------------------------------------------------------ | -------- | ------------------------------------- |
| RNG sequence fixed for seed, range bounds, state round-trip  | unit     | `tests/adapters/mulberry32.test.ts`   |
| same seed + commands → same hash; different seed → different | scenario | `tests/scenarios/determinism.test.ts` |
| 60/120/144 Hz cadences → same hash                           | scenario | same                                  |
| command-log replay                                           | scenario | same                                  |

## Open questions

- None.

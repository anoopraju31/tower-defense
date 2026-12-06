# Ports and adapters

A **port** is an interface in `src/core/ports`. An **adapter** implements it. The composition root chooses which
adapter is live, from feature flags. Definitions live in code (`src/core/ports/*.ts`); this page is the map.

## Catalog

| Port                | Purpose                                   | Baseline adapter (Phases 1–4)                                           | Optimized adapter (Phase 6)                           | Flag          | Spec            |
| ------------------- | ----------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------- | ------------- | --------------- |
| `System`            | One step of the tick pipeline             | Naive systems                                                           | Layout-specialized systems                            | (via `store`) | SIM-04          |
| `EntityStore`       | Lifecycle of one entity kind              | `ObjectStore` (object per entity)                                       | `SoaStore` (typed arrays, swap-remove, free list)     | `store`       | SIM-02, ADR-003 |
| `SpatialIndex`      | Broad-phase "who is near (x, y)"          | `BruteForceIndex`                                                       | `UniformGridIndex` (counting sort)                    | `index`       | SIM-05, ADR-004 |
| `TargetingStrategy` | Pick one target from candidates           | `FirstStrategy`, `LastStrategy`, `StrongestStrategy`, `ClosestStrategy` | Same strategies + staggered retargeting in the system | `targeting`   | SIM-06          |
| `AttackBehavior`    | What firing does, per tower type          | Projectile, splash, beam, aura behaviors                                | Batch-specialized behaviors                           | (content)     | SIM-07          |
| `Renderer`          | Draw a frame from a read-only view        | `Canvas2DBaselineRenderer`                                              | `Canvas2DOptimizedRenderer`, `WebGL2Renderer`         | `renderer`    | RND-01..04      |
| `Rng`               | Seeded randomness                         | `Mulberry32Rng`                                                         | —                                                     | `seed`        | SIM-11          |
| `Clock`             | Monotonic time for the loop/metrics       | `PerformanceClock`                                                      | —                                                     | —             | SIM-01          |
| `FrameScheduler`    | rAF abstraction so the loop runs headless | `RafScheduler`, `ManualScheduler` (tests)                               | —                                                     | —             | SIM-01          |
| `Metrics`           | Allocation-free timing/counters           | `NullMetrics`                                                           | `RingBufferMetrics` (feeds PerfOverlay)               | `perf`        | PERF-01         |

## Why stores and systems are swapped together

The brief demands "no per-entity virtual dispatch in hot loops". If systems read entity fields through an interface
(`store.getX(i)`), every field access is a dynamic call. Instead:

- `EntityStore` covers **lifecycle only** (create, remove, has, count, id ↔ dense index). Commands, tests, and the UI use it.
- Every store exposes its `layout` tag (`'objects'` or `'soa'`).
- Systems are **layout-specialized**. A system checks the layout **once per update** and runs a tight loop written for
  that layout. The branch costs one comparison per tick, not one call per entity.

So the abstraction boundary sits at the batch level: one decision per system per tick.

## Batch-shaped ports

Ports that sit on hot paths take and return **arrays and counts**, never per-entity callbacks:

- `SpatialIndex.rebuild(count, ids, xs, ys)` takes typed arrays; `queryCircle(x, y, r, out)` writes ids into a caller-owned
  `Int32Array` and returns how many it wrote. No result objects, no closures.
- `TargetingStrategy.pick(candidates)` receives a pre-filled `TargetCandidates` block (ids, progress, hp, distance²) and
  returns a candidate index.
- `Metrics.systemBegin(id)` / `systemEnd(id)` use numeric ids, not strings.

The baseline adapters honour the same signatures. They are naive in the **algorithm** (brute force, one draw call per
entity), not in the interface, so the swap is a pure implementation change.

## Adding a port or adapter

1. Write or update the spec (contract, invariants, perf budget).
2. Add the interface to `src/core/ports` (types only).
3. Implement the adapter in the right folder (`dependency-rules.md`).
4. Register it in the composition root behind a flag value. Keep the baseline value.
5. Add a contract test that runs against **every** adapter of that port.

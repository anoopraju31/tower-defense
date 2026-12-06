# ADR-004: Uniform grid spatial index

- **Status:** Accepted (target for step 6.2; baseline is brute force)
- **Date:** 2026-12-06
- **Related specs:** SIM-05, SIM-06, PERF-05

## Context

Targeting with brute force costs `towers × enemies` distance checks per tick: 100 × 5,000 = 500,000 per tick, 30 M/s at
60 Hz. Splash damage and viewport culling need the same "what is near here" query.

## Options considered

| Option                                               | Pros                                                                       | Cons                                                                                           |
| ---------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Brute force                                          | Trivial, exact                                                             | O(T·E)                                                                                         |
| Quadtree                                             | Adapts to clustering                                                       | Allocation-heavy rebuilds or complex incremental updates; pointer-chasing                      |
| **Uniform grid, rebuilt each tick by counting sort** | O(E) rebuild with flat arrays, O(cells in radius) queries, zero allocation | Cell size must be tuned to typical query radius; clustered enemies on a path crowd a few cells |
| Sweep and prune                                      | Good for pairwise                                                          | Our queries are point-radius, not pairwise                                                     |

## Decision

`UniformGridIndex`: cell size ≈ typical tower range / 2 (tuned in 6.2 with the ramp test). Rebuild each tick:
count per cell → prefix sum → scatter ids into one `Int32Array`. Queries visit only cells overlapping the query circle's
bounding box and test exact distance. Same port as `BruteForceIndex`; flag `index=brute|grid`.

## Consequences

- Positive: targeting and splash cost scale with local density, not total enemies; reused for culling (RND-05).
- Negative: rebuild every tick even if few enemies moved (acceptable: O(E) with tiny constants).
- Revisit if: profiling shows the rebuild dominating, then consider incremental cell updates.

## Verification

Contract test: grid and brute force return identical sets for randomized queries. NUMBERS.md row for 6.2;
ramp-test breaking point for enemies before/after.

# ADR-003: Struct-of-arrays typed-array entity stores

- **Status:** Accepted (target for step 6.1; baseline uses object stores)
- **Date:** 2026-12-06
- **Related specs:** SIM-02, PERF-05

## Context

At 5,000 enemies and 1,000 projectiles, per-entity JS objects create GC pressure (spawn/despawn churn), scatter data in
memory, and make iteration pointer-chasing. The brief asks for stable memory over a 50-wave run.

## Options considered

| Option                                         | Pros                                                                                                          | Cons                                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Object per entity (array of objects)           | Readable, idiomatic                                                                                           | Allocation per spawn; GC pauses; hidden-class drift if fields are added late; removal by `splice` is O(n) |
| Object pool                                    | Fewer allocations                                                                                             | Still pointer-chasing; pooled objects stay large; easy to leak stale references                           |
| **SoA typed arrays + swap-remove + free list** | Zero allocation after init; contiguous columns; O(1) add/remove; trivially copyable for workers or GPU upload | Less readable; IDs need generations to detect stale handles; fixed capacity                               |

## Decision

Baseline (Phases 1–4): `ObjectStore` — one object per entity, `splice` removal. It is honest, idiomatic code.

Optimized (step 6.1): `SoaStore` — one `Float32Array`/`Int32Array`/`Uint8Array` per field, sized to a capacity from config,
dense packing with swap-remove, `slotOf[id]` / `idAt[dense]` maps, generation-tagged IDs, free list for slots.
Flag: `store=objects|soa`. Systems are layout-specialized (see `ports-and-adapters.md`).

## Consequences

- Positive: zero steady-state allocation; flat heap in the soak test; cache-friendly loops; direct upload to WebGL buffers.
- Negative: two code paths per system for the life of the project (required by the "baseline stays selectable" rule).
- Negative: hard capacity. Overflow policy: spawn is refused and counted (`Metrics` counter), never a crash.

## Verification

NUMBERS.md rows for 6.1 (frame p95, % > 33 ms, heap MB before/after); soak heap slope (PERF-06).

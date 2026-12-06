# SOLID mapping

How each principle appears in this codebase, with the concrete place a reviewer can check. Performance comes first in
hot paths, so where a principle is applied at batch level instead of per object, this page says so.

| Principle                 | Where                                 | How                                                                                                                                                            |
| ------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S**ingle responsibility | `System`s                             | Each system does one step (movement, targeting, firing, ...). Pipeline order is a separate concern (SIM-04).                                                   |
|                           | Stores vs systems                     | Stores own data and lifecycle; systems own behavior. Entities have no methods.                                                                                 |
|                           | UI widgets                            | Each HUD widget owns one DOM node and one dirty flag (UI-01).                                                                                                  |
| **O**pen/closed           | `AttackBehavior`, `TargetingStrategy` | New tower behavior or targeting mode = new strategy + data entry; systems unchanged.                                                                           |
|                           | Content                               | Towers, enemies, waves are data (DATA-01..03). New content needs no code.                                                                                      |
|                           | Adapters                              | New spatial index or renderer = new adapter + registry entry; core unchanged.                                                                                  |
| **L**iskov substitution   | Port contract tests                   | One test suite per port runs against every adapter (for example, the same queries against `BruteForceIndex` and `UniformGridIndex` must return the same sets). |
| **I**nterface segregation | Ports                                 | `EntityStore` is lifecycle only; `RenderView` is read-only; `CommandSink` only accepts commands; `EventSource` only subscribes.                                |
| **D**ependency inversion  | Core ↔ adapters                       | Core depends on `src/core/ports`; the composition root injects concrete classes. Enforced by `dependency-rules.md`.                                            |

## Deliberate trade-offs

- **No per-entity polymorphism.** Strategies are chosen per tower type or per batch, then run as tight loops. Calling an
  interface method per entity per tick would defeat the performance goals (`hot-path-rules.md`).
- **Layout-specialized systems.** Systems know whether a store is `objects` or `soa` (see `ports-and-adapters.md`).
  This weakens "depend only on abstractions" inside the core, in exchange for monomorphic inner loops. The layout switch
  happens once per system update.

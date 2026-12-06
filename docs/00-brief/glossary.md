# Glossary

One meaning per term. Code, specs, and PRs use these words exactly. If you need a new term, add it here in the same change.

## Time and loop

| Term            | Meaning                                                                                                               |
| --------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Frame**       | One `requestAnimationFrame` callback. Variable duration; depends on the display and load.                             |
| **Tick**        | One fixed simulation step of `SIM_DT = 1/60 s`. The only unit of simulated time. Gameplay never reads frame time.     |
| **Accumulator** | Real elapsed time (scaled by game speed) not yet consumed by ticks. Ticks run while `accumulator >= SIM_DT`.          |
| **Max steps**   | Cap on ticks per frame (spiral-of-death guard). Excess accumulated time is dropped and counted as _dropped sim time_. |
| **Game speed**  | Multiplier (0.5x, 1x, 2x, 3x) applied to elapsed time before it enters the accumulator. It never changes `SIM_DT`.    |
| **Alpha**       | `accumulator / SIM_DT` after ticking, in `[0, 1)`. The renderer interpolates `prev -> current` by alpha.              |
| **Pause**       | Loop keeps rendering; no time enters the accumulator.                                                                 |

## World and entities

| Term            | Meaning                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------ |
| **Entity**      | An enemy, tower, or projectile. Identified by an `EntityId` (integer). No behavior lives on entities.        |
| **EntityId**    | Integer handle `(generation << 20)                                                                           | slot` once SoA is in. Baseline uses a monotonic integer. Never reused while the entity is alive. |
| **Store**       | Owner of all entities of one kind (`EnemyStore`, `TowerStore`, `ProjectileStore`). Implements `EntityStore`. |
| **Layout**      | How a store keeps data: `objects` (one JS object per entity, baseline) or `soa` (struct of typed arrays).    |
| **Dense index** | Position `0..count-1` inside a store's packed storage. Changes on removal; never persist it.                 |
| **Swap-remove** | Removal by moving the last element into the hole. O(1), changes the dense index of the moved entity.         |
| **Free list**   | Stack of unused slots for O(1) allocation without growth.                                                    |
| **World**       | The simulation state: stores, map, economy, wave state, RNG, tick counter, event queue.                      |
| **System**      | A stateless-per-entity step `update(world, dt)` run in a fixed order each tick.                              |
| **Pipeline**    | The ordered list of systems. Order is a contract (SIM-04).                                                   |

## Map and movement

| Term            | Meaning                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| **Path**        | A polyline from a spawn point to the base, in world units. Precomputed with cumulative segment lengths. |
| **Progress**    | Distance an enemy has travelled along its path (world units). The only movement state an enemy stores.  |
| **Leak**        | An enemy reaching the base. It deals _leak damage_ to player health and is removed without reward.      |
| **Tile**        | Grid cell of the map (buildable, path, or blocked). Towers occupy exactly one tile.                     |
| **World units** | Simulation coordinates. 1 tile = `TILE_SIZE` world units. Independent of screen pixels.                 |

## Combat and content

| Term                  | Meaning                                                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Tower type**        | Data record (cost, range, cooldown, damage, behavior id, tiers).                                                                         |
| **Tier**              | Upgrade level of a tower (1..N). Each tier has its own stats from data.                                                                  |
| **AttackBehavior**    | Strategy deciding what a tower does when it fires (spawn projectile, beam, aura, splash). Selected per tower type, dispatched per batch. |
| **TargetingMode**     | Player-chosen priority: `first`, `last`, `strongest`, `closest`.                                                                         |
| **TargetingStrategy** | Implementation of one targeting mode over a candidate batch.                                                                             |
| **Candidates**        | Enemies returned by a spatial query for one tower, before the strategy picks one.                                                        |
| **Projectile**        | Homing entity that travels toward its target and applies damage on contact.                                                              |
| **Splash**            | Damage applied to all enemies within a radius of an impact point.                                                                        |
| **Armor**             | Flat damage reduction per hit. _Armor piercing_ ignores some or all armor.                                                               |
| **Status effect**     | Timed modifier on an enemy (slow, burn). Has a stacking rule.                                                                            |
| **Splitter**          | Enemy that spawns children on death.                                                                                                     |
| **Wave**              | A scheduled set of spawn groups. Wave N begins when called or when its timer ends.                                                       |
| **Spawn group**       | `count` enemies of one type, spawned at `interval` ticks, from one spawn point.                                                          |
| **Early call**        | Starting the next wave before its timer ends, for a currency bonus.                                                                      |

## Architecture

| Term                 | Meaning                                                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Port**             | Interface the core depends on (`SpatialIndex`, `Rng`, `Metrics`, ...). Lives in `src/core/ports`. Types only.               |
| **Adapter**          | A concrete implementation of a port, outside the core (`BruteForceIndex`, `UniformGrid`, `Canvas2DRenderer`).               |
| **Composition root** | The single module that chooses adapters (from feature flags) and wires them. The only module allowed to import every layer. |
| **Command**          | A player intent (`PlaceTower`, `UpgradeTower`, `SellTower`, ...). Validated, queued, applied at the start of the next tick. |
| **Event**            | A fact emitted by the core (`EnemyKilled`, `TowerPlaced`, ...). Consumed by app/UI after ticks.                             |
| **Feature flag**     | Named switch selecting an implementation (e.g. `index=grid`). Set by URL param or debug panel.                              |

## Performance

| Term                  | Meaning                                                                                               |
| --------------------- | ----------------------------------------------------------------------------------------------------- |
| **Baseline**          | The deliberately naive implementation built in Phases 1 to 4. Always selectable via flags.            |
| **Hot path**          | Code executed per entity per tick or per frame. Files named `*.hot.ts`; lint-enforced rules apply.    |
| **Stress scenario**   | Seeded scene with 5,000 enemies, 100 towers, 1,000 projectiles held constant (PERF-02).               |
| **Frame time**        | Time between consecutive rAF callbacks, as measured by the harness.                                   |
| **p95 frame time**    | 95th percentile of frame times in a measurement window. Target: <= 22.2 ms (45 FPS).                  |
| **Over-budget frame** | Frame time > 33.3 ms. Target: < 5% of frames.                                                         |
| **Ramp test**         | Load increased in steps until p95 crosses 33 ms. The step where it crosses is the **breaking point**. |
| **Culling**           | Skipping draw work for objects outside the camera viewport.                                           |
| **Batching**          | Drawing many objects with shared state in one pass, minimizing state changes.                         |
| **Instancing**        | WebGL2 drawing of N copies of a mesh in one draw call with per-instance attributes.                   |
| **Static layer**      | Pre-rendered offscreen image of the map, redrawn only when the map or zoom changes.                   |
| **Soak**              | Long run (full 50 waves at max speed) sampling heap to check memory stability.                        |

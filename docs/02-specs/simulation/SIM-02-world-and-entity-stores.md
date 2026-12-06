# SIM-02: World and entity stores

- **ID:** SIM-02
- **Status:** Accepted (baseline layout); SoA layout specified in PERF-05 / step 6.1
- **Implements requirements:** foundation for all F*, P1, P5
- **Built in step(s):** 1.2 (baseline), 6.1 (SoA)
- **Related:** ADR-003, SIM-04, `ports/entity-store.ts`

## Purpose

Hold all simulation state in one `World` object and own the lifecycle of enemies, towers, and projectiles.

## Contract

### EntityStore port (lifecycle only)

See `src/core/ports/entity-store.ts`. `create`, `remove`, `has`, `denseIndexOf`, `idAt`, `clear`, `count`, `capacity`,
`layout`.

### Baseline: `ObjectStore<R>` (`src/core/world/object-store.ts`), layout `'objects'`

```ts
new ObjectStore<R extends { id: EntityId }>(capacity, makeRecord: (id) => R)
readonly items: R[]          // dense, live entities in creation order
get(id): R | undefined       // via Map<EntityId, R>
```

- `create()` allocates a fresh record object with `makeRecord(nextId++)`, pushes it, registers it in the map.
- `remove(id)` uses `items.indexOf` + `splice`: O(n), preserves order. `// BASELINE` (swap-remove in 6.1).
- Ids are monotonic from 1 and never reused (until `clear()`).

### Records (`src/core/world/records.ts`)

| Record             | Fields                                                                                                                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EnemyRecord`      | `id, type (index into content.enemies), path (index), progress, x, y, prevX, prevY, hp, maxHp, speed, radius, reward, score, leakDamage, armor, slowResist, wave, slow, slowTicks, burnStacks, burnDps, burnTicks, alive` |
| `TowerRecord`      | `id, type, tier (1-based), tileX, tileY, x, y, range, damage, cooldownTicks, cooldownLeft, projectileSpeed, targetId, mode, invested, firedTick, shotX, shotY`                                                            |
| `ProjectileRecord` | `id, x, y, prevX, prevY, targetId, targetX, targetY, damage, speed, towerType, tier, alive`                                                                                                                               |

### World (`src/core/world/world.ts`)

```ts
interface World {
  tick: number; status: 'playing' | 'won' | 'lost';
  readonly map: GameMap; readonly content: ContentTables; readonly config: WorldConfig;
  readonly enemies: EnemyStore; readonly towers: TowerStore; readonly projectiles: ProjectileStore;
  readonly economy: { money: number; health: number; score: number };
  readonly towerAt: Int32Array;            // per tile: tower id or NO_ENTITY (-1)
  readonly waves: WaveState;               // SIM-09 (replaced the Phase 1 flat schedule in 3.5)
  spatial: SpatialIndex; readonly rng: Rng; readonly events: EventSink;
}
createWorld(options: { map, content, config, spatial, rng, events, waves? }): World  // waves default: content.waves
```

`EnemyStore`, `TowerStore`, `ProjectileStore` are unions of the concrete store types (only `ObjectStore<...>` until 6.1).
Systems narrow on `layout` once per update (ports-and-adapters.md).

## Invariants

1. `count === items.length`; `items[i].id === idAt(i)`; `denseIndexOf(idAt(i)) === i`.
2. An id is never returned by `create` twice before `clear()`.
3. `create()` returns `-1` at capacity and does not change state.
4. An entity with `alive === false` is still in the store until Cleanup (SIM-04) removes it at the end of the tick.
5. `towerAt[ty * width + tx]` is the id of the tower on that tile or -1; it is updated by place/sell only.

## Edge cases

| Case                 | Expected behavior           |
| -------------------- | --------------------------- |
| `remove` unknown id  | returns false               |
| `get` after `remove` | undefined                   |
| `clear()`            | count 0, ids restart from 1 |

## Performance budget

Baseline: allocation per spawn allowed; O(n) removal allowed (it is the thing step 6.1 measures).
Target after 6.1: zero allocation per tick, O(1) create/remove.

## Tests

| Test                                                                      | Kind                            | File                                            |
| ------------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------- |
| EntityStore contract (create/remove/has/indexes/capacity/clear)           | contract, runs for every layout | `tests/contracts/entity-store.contract.test.ts` |
| World creation: economy from config, empty stores, towerAt filled with -1 | unit                            | `tests/core/world.test.ts`                      |

## Open questions

- None.

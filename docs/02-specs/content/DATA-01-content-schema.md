# DATA-01: Content schema and validation

- **ID:** DATA-01
- **Status:** Accepted
- **Implements requirements:** F3, F4, F2 (validation side), E-rows on data-driven design
- **Built in step(s):** 3.1
- **Related:** DATA-02, DATA-03, DATA-04, SIM-03 (map validation uses the same "report every problem" style)

## Purpose

All gameplay content (towers, enemies, waves) is plain data. The core never hard-codes a tower or an enemy. This spec
defines the raw shapes the data layer writes, the resolved shapes the core consumes, and the validation that turns
one into the other at load time, so a typo fails loudly at boot instead of producing a silent `NaN` mid-game.

## Contract

`src/core/content/types.ts` (types), `src/core/content/validate.ts` (validation), data in `src/data/content/`.

```ts
// Raw (authored) shapes: optional fields have documented defaults.
interface EnemyTypeDef {
  id;
  name;
  hp;
  speed;
  radius;
  reward;
  score;
  leakDamage;
  armor?: number /* 0 */;
  slowResist?: number /* 0, in [0,1] */;
  split?: { into: EnemyTypeId; count: number } /* none */;
  boss?: boolean; /* false */
}
interface TowerTierDef {
  cost;
  damage;
  range;
  cooldownTicks;
  projectileSpeed /* 0 for non-projectile kinds */;
  splashRadius?: number;
  slow?: { factor: number; ticks: number };
  burn?: { dps: number; ticks: number };
  armorPiercing?: boolean;
}
interface TowerTypeDef {
  id;
  name;
  behavior: AttackKind;
  tiers: TowerTierDef[];
}
type AttackKind = 'projectile' | 'splash' | 'pulse' | 'hitscan';
interface RawContent {
  towers: TowerTypeDef[];
  enemies: EnemyTypeDef[];
  waves: WaveSetDef; /* DATA-04 */
}

// Resolved shapes (ContentTables): every optional field filled with its default, references turned into indexes.
function buildContent(raw: RawContent): ContentTables; // throws ContentValidationError
function validateContent(raw: unknown): string[]; // every problem, empty when valid
class ContentValidationError extends Error {
  readonly problems: readonly string[];
}
```

`validateContent` takes `unknown` so the same check works for JSON loaded at runtime (not used yet) and for the typed
TS data files (which the compiler already shape-checks).

## Invariants

1. `buildContent` either returns fully resolved tables or throws with **all** problems listed (not just the first).
2. Ids are unique per kind and match `^[a-z][a-z0-9-]*$`.
3. Numbers are finite. Money and score values (`cost`, `reward`, `score`, `leakDamage`, wave bonuses) and tick counts
   are non-negative **integers** (SIM-10 invariant 4). `hp`, `speed`, `radius`, `damage`, `range` are `> 0`.
4. Each tower has ≥ 1 tier. `projectile`/`splash` tiers need `projectileSpeed > 0`; `splash` tiers need
   `splashRadius > 0`; `slow.factor` ∈ (0, 1); `burn.dps > 0`; effect `ticks` ≥ 1.
5. `slowResist` ∈ [0, 1]; `armor ≥ 0`.
6. `split.into` names an existing enemy, `split.count ≥ 1`, and split chains are acyclic.
7. Waves reference existing enemies, every wave spawns ≥ 1 enemy, and there are ≥ 50 waves (F2).
8. Resolved tables are frozen data: the core never mutates them.

## Edge cases

| Case                             | Expected behavior                                                 |
| -------------------------------- | ----------------------------------------------------------------- |
| Unknown `behavior` string        | problem: `towers[i] (id): behavior "x" is not one of ...`         |
| `split.into` refers to itself    | problem: cycle                                                    |
| Field missing in JSON-like input | problem naming the path (`enemies[2].hp`), no exception from read |
| Extra unknown fields             | ignored (forward compatible)                                      |

## Performance budget

Load time only; n/a.

## Tests

| Test                                                                                                      | Kind | File                                    |
| --------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------- |
| shipped content validates; defaults filled; every rule above has a failing example; all problems reported | unit | `tests/core/content-validation.test.ts` |

## Open questions

- None.

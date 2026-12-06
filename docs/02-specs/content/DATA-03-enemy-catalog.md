# DATA-03: Enemy catalog

- **ID:** DATA-03
- **Status:** Accepted (numbers tuned in 3.6; `src/data/content/enemies.ts` is authoritative for values)
- **Implements requirements:** F4
- **Built in step(s):** 3.3, tuned 3.6
- **Related:** SIM-07 (armor, split), SIM-08 (slow resist), DATA-04

## Purpose

At least four enemies that demand different answers from the player.

## Contract

| Id         | Trait                                                             | Countered by      |
| ---------- | ----------------------------------------------------------------- | ----------------- |
| `grunt`    | baseline                                                          | anything          |
| `runner`   | fast, fragile                                                     | slow, rapid fire  |
| `tank`     | slow, high hp, **armor**                                          | sniper (piercing) |
| `swarmer`  | tiny, very many, low hp                                           | splash, pulse     |
| `splitter` | on death **splits** into 3 swarmers                               | splash            |
| `boss`     | huge hp, armor, **slow resist**, big leak damage; every 10th wave | everything        |

Rules the catalog test enforces:

1. ≥ 4 enemy types with distinct trait sets (speed band, armor, split, slow resist, boss).
2. Exactly one boss type, with the highest hp and leak damage.
3. Split children are smaller than their parent (hp and radius).

## Invariants

1. Armor reduces each hit by a flat amount, never below 25% of the hit (SIM-07 §Damage).

## Edge cases

n/a (data).

## Performance budget

n/a.

## Tests

`tests/core/catalog.test.ts`.

## Open questions

- None.

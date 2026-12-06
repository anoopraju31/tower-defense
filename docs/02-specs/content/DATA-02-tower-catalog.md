# DATA-02: Tower catalog

- **ID:** DATA-02
- **Status:** Accepted (numbers tuned in 3.6; `src/data/content/towers.ts` is authoritative for values)
- **Implements requirements:** F3, F8
- **Built in step(s):** 3.2, tuned 3.6
- **Related:** SIM-07 (AttackBehaviors), SIM-08 (effects), DATA-01

## Purpose

At least three towers that play differently, not three colors of the same gun. Each tower has a different
`AttackBehavior` and a different job.

## Contract

| Id       | Behavior     | Job                                                     | Upgrade path (3 tiers)                   |
| -------- | ------------ | ------------------------------------------------------- | ---------------------------------------- |
| `rapid`  | `projectile` | Cheap single-target DPS, early game; weak against armor | faster, more damage, a little more range |
| `cannon` | `splash`     | Area damage against groups (swarmers, split children)   | bigger radius; tier 3 shells **burn**    |
| `frost`  | `pulse`      | Hits every enemy in range at once and **slows** them    | stronger and longer slow, more range     |
| `sniper` | `hitscan`    | Very long range, slow, huge hits that **ignore armor**  | more damage, range, faster reload        |

Rules the catalog test enforces (`tests/core/catalog.test.ts`):

1. ≥ 3 tower types, each with a distinct `behavior`.
2. Each type has 3 tiers; upgrades never reduce damage or range; total cost grows with tier.
3. Exactly one tower type is armor piercing; exactly one applies slow; at least one applies burn.

## Invariants

1. A tower's stats come from `tiers[tier − 1]` only (no hidden modifiers).

## Edge cases

n/a (data).

## Performance budget

n/a.

## Tests

See rules above: `tests/core/catalog.test.ts`.

## Open questions

- None.

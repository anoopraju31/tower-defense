# SIM-08: Status effects

- **ID:** SIM-08
- **Status:** Accepted
- **Implements requirements:** F3, F4 (variety), Q2 (feedback via tints)
- **Built in step(s):** 3.4
- **Related:** SIM-07, DATA-02, DATA-03, SIM-04 (StatusEffects is pipeline slot 6)

## Purpose

Slow and burn give towers effects beyond raw damage. They are per-enemy numbers updated by one system once per tick,
with no per-entity timers (P8).

## Contract

Per-enemy fields (SIM-02 records): `slow` (fraction of speed removed, 0..1), `slowTicks`, `burnStacks`,
`burnDps` (per stack), `burnTicks`.

```ts
// src/core/world/effects.ts — called by AttackBehaviors on hit.
function applySlow(enemy, factor: number, ticks: number): void;
function applyBurn(enemy, dps: number, ticks: number): void;
// src/core/systems/status-effects.ts
class StatusEffectsSystem implements System   // id 6, after ProjectileMovement, before Cleanup
```

### Rules

| Effect   | Stacking                                                                                                                                                                                 |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Slow** | Does **not** stack. Effective factor = `factor × (1 − slowResist)`; the stronger of current and new wins; duration becomes `max(remaining, new)`. Movement speed = `speed × (1 − slow)`. |
| **Burn** | **Stacks** up to `MAX_BURN_STACKS = 3`. Each application adds one stack, sets dps-per-stack to the max of current and new, and refreshes the duration to `max(remaining, new)`.          |

StatusEffectsSystem, per alive enemy, per tick:

1. If `burnTicks > 0`: `damageEnemy(world, e, burnStacks × burnDps × dt, pierce = true)` (burn ignores armor);
   `burnTicks−−`; at 0 clear stacks and dps.
2. If `slowTicks > 0`: `slowTicks−−`; at 0 set `slow = 0`.

Effects applied on tick _t_ first change movement on tick _t + 1_ (EnemyMovement runs before combat).

## Invariants

1. `0 ≤ slow < 1`; a slowed enemy still moves forward.
2. `burnStacks ≤ MAX_BURN_STACKS`.
3. Effects never outlive their ticks: after `ticks` updates without reapplication, the effect is gone.
4. A burn kill pays reward/score once (goes through `damageEnemy`).
5. Effects do nothing to dead enemies.

## Edge cases

| Case                                | Expected behavior                          |
| ----------------------------------- | ------------------------------------------ |
| Weaker slow applied during stronger | strength stays, duration extends if longer |
| `slowResist = 1`                    | slow has no effect (factor 0)              |
| Burn kills and splitter splits      | children spawn as with any kill (SIM-07)   |

## Performance budget

Baseline: one pass over all enemies, O(E). Same in Phase 6 (SoA), allocation-free.

## Tests

| Test                                                                                                                         | Kind | File                                |
| ---------------------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------- |
| slow strength/duration rules, resist, movement uses slow, burn stacking cap, burn ignores armor, expiry, burn kill pays once | unit | `tests/core/status-effects.test.ts` |

## Open questions

- None.

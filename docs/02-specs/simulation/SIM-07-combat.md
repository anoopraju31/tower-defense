# SIM-07: Combat

- **ID:** SIM-07
- **Status:** Accepted (single-target projectile baseline); AttackBehaviors (splash, beam/aura, sniper) in step 3.2
- **Implements requirements:** F5, F10, F11, F12
- **Built in step(s):** 1.4 (leaks), 1.7, 3.2, 6.4
- **Related:** SIM-04, SIM-06, SIM-10

## Purpose

Move enemies, let towers fire homing projectiles at their targets, apply damage, and resolve deaths and leaks.

## Contract

### EnemyMovementSystem (1.4)

For each alive enemy: `prevX/prevY ← x/y`; `progress += speed × dt`; if `progress >= path.length`: **leak**, else
`path.positionAt(progress)` → `x, y`.

**Leak:** `alive = false`; `economy.health = max(0, health − leakDamage)`; emit `EnemyLeaked`. If health reaches 0:
`status = 'lost'`, emit `GameLost` (once). No reward, no score.

### TowerFiringSystem (1.7)

Every tick for each tower: `cooldownLeft = max(0, cooldownLeft − 1)`. If `cooldownLeft === 0` and `targetId` is set:
create a projectile at the tower with `targetId`, `damage`, `speed = projectileSpeed`; `cooldownLeft = cooldownTicks`.
A full store (`create() === -1`) skips the shot and does not reset the cooldown.

### ProjectileSystem (1.7) — movement + collision + damage

For each alive projectile:

1. `prev ← pos`. If the target is alive, refresh `targetX/targetY` from it (homing). Otherwise keep the last known point.
2. Move toward `(targetX, targetY)` by `speed × dt`; if the remaining distance ≤ step, snap to the point.
3. **Collision (baseline, flag `projectiles=all-enemies`):** test the projectile against **every** alive enemy:
   `dist² ≤ (enemy.radius + PROJECTILE_RADIUS)²` **and** `enemy.id === targetId` → hit. `// BASELINE` generic
   all-pairs collision pass; 6.4 tests only the own target.
4. **Hit:** `enemy.hp −= damage`; projectile `alive = false`. If `hp ≤ 0` and the enemy was alive: `alive = false`;
   `money += reward`; `score += score`; emit `EnemyKilled`.
5. A projectile that reached the last known point of a dead target expires (`alive = false`, no damage).

Damage semantics are identical under both `projectiles` flag values (the optimization changes cost, not outcome).

## Invariants

1. An enemy is killed (reward/score/event) at most once.
2. A projectile damages at most one enemy (single-target; splash in 3.2) and only its own target.
3. A tower never fires more than once per `cooldownTicks` ticks.
4. Money and score only increase through kills (and commands, APP-02); health only decreases through leaks.
5. `status = 'lost'` exactly when health reaches 0; `GameLost` is emitted once.

## Edge cases

| Case                                                 | Expected behavior                                                                                                |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Two projectiles kill the same enemy on the same tick | the first hit kills; the second finds `alive === false`, does not hit, flies to the last known point and expires |
| Target leaks while projectile in flight              | projectile expires at last known point                                                                           |
| Overkill damage                                      | hp goes negative; no extra effect                                                                                |
| Leak damage > remaining health                       | health clamps to 0                                                                                               |

## Performance budget

Baseline collision: O(P × E) = 1,000 × 5,000 = 5M tests per tick at stress (the cost removed in 6.4).
Target after 6.4: O(P).

## Tests

| Test                                                                       | Kind | File                                |
| -------------------------------------------------------------------------- | ---- | ----------------------------------- |
| movement along path, prev positions, leak damage, game over once           | unit | `tests/core/enemy-movement.test.ts` |
| cooldown cadence, full store, homing, hit, kill once, reward/score, expiry | unit | `tests/core/combat.test.ts`         |

## Open questions

- None.

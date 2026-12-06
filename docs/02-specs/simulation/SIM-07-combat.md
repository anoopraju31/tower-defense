# SIM-07: Combat

- **ID:** SIM-07
- **Status:** Accepted (projectile baseline 1.7; AttackBehaviors, armor, split 3.2–3.3)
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

### TowerFiringSystem (1.7, AttackBehaviors 3.2)

Every tick for each tower: `cooldownLeft = max(0, cooldownLeft − 1)`. Towers with `cooldownLeft === 0` and a living
target are **ready**. The system collects ready towers into one bucket per `AttackKind`, then calls each behavior
**once with its whole batch** (no per-tower virtual dispatch; ADR-002 "abstractions at batch level"):

```ts
// src/core/combat/attack-behaviors.ts
interface AttackBehavior {
  readonly kind: AttackKind;
  fire(world: World, ready: readonly TowerRecord[], count: number): void;
}
```

| Kind         | Fire                                                                                          | Impact                                                                                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `projectile` | homing projectile with `damage`, `speed`, `towerType`, `tier`                                 | single target (ProjectileSystem)                                                                                                                          |
| `splash`     | same projectile                                                                               | the directly hit target, plus every other alive enemy within `splashRadius` of the impact point (spatial index query), each once; burn if the tier has it |
| `pulse`      | no projectile: every alive enemy within `range` takes `damage` and slow (spatial index query) | immediate                                                                                                                                                 |
| `hitscan`    | no projectile: the target takes `damage` immediately, armor piercing if the tier says so      | immediate                                                                                                                                                 |

Each shot sets `cooldownLeft = cooldownTicks`, `firedTick = tick`, `shotX/shotY` = target position (renderer draws a
short beam/ring flash from these; no effect entities until RND-07). A full projectile store skips the shot and keeps
the tower ready.

### Damage (`damageEnemy`, 3.3)

`damageEnemy(world, enemy, amount, pierce)`: unless `pierce`, `amount = max(amount − armor, 0.25 × amount)`.
On the killing blow (once): reward, score, `EnemyKilled`, and if the enemy type has `split`, spawn `split.count`
children of `split.into` on the same path, `wave`, and `hpScale` as the parent, at `progress − 8 × i` (clamped ≥ 0).
A full store skips children.

### ProjectileSystem (1.7) — movement + collision + damage

For each alive projectile:

1. `prev ← pos`. If the target is alive, refresh `targetX/targetY` from it (homing). Otherwise keep the last known point.
2. Move toward `(targetX, targetY)` by `speed × dt`; if the remaining distance ≤ step, snap to the point.
3. **Collision (baseline, flag `projectiles=all-enemies`):** test the projectile against **every** alive enemy:
   `dist² ≤ (enemy.radius + PROJECTILE_RADIUS)²` **and** `enemy.id === targetId` → hit. `// BASELINE` generic
   all-pairs collision pass; 6.4 tests only the own target.
4. **Hit:** `damageEnemy(world, enemy, damage, pierce)` (single target) or the splash rule above; projectile
   `alive = false`. Tier effects (slow, burn: SIM-08) are applied to every enemy hit.
5. A projectile that reached the last known point of a dead target expires (`alive = false`, no damage).

Damage semantics are identical under both `projectiles` flag values (the optimization changes cost, not outcome).

## Invariants

1. An enemy is killed (reward/score/event) at most once.
2. A `projectile` shot damages at most one enemy, its own target. A `splash` shot damages only enemies within
   `splashRadius` of the impact point, each once.
3. A tower never fires more than once per `cooldownTicks` ticks.
4. Money and score only increase through kills (and commands, APP-02); health only decreases through leaks.
5. `status = 'lost'` exactly when health reaches 0; `GameLost` is emitted once.

## Edge cases

| Case                                                 | Expected behavior                                                                                                |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Two projectiles kill the same enemy on the same tick | the first hit kills; the second finds `alive === false`, does not hit, flies to the last known point and expires |
| Target leaks while projectile in flight              | projectile expires at last known point                                                                           |
| Overkill damage                                      | hp goes negative; no extra effect                                                                                |
| Splash projectile whose target died in flight        | explodes at the last known point (splash still applies); single-target projectiles just expire                   |
| Splitter killed by splash                            | children spawn; they are not hit by the same explosion (not in this tick's index)                                |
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

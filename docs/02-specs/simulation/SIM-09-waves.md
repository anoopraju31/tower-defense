# SIM-09: Waves

- **ID:** SIM-09
- **Status:** Accepted
- **Implements requirements:** F2, F13, F18
- **Built in step(s):** 3.5
- **Related:** DATA-04 (content), SIM-10 (bonuses), APP-02 (`CallNextWave`), SIM-04 (WaveSpawner slot 0)

## Purpose

Run the wave sequence at runtime: when waves start, spawn their enemies on schedule, detect when each wave is
cleared, pay bonuses, and declare victory after the last wave. Replaces the Phase 1 flat spawn schedule.

## Contract

```ts
// src/core/waves/wave-state.ts
interface CompiledWave {
  number;
  entries: readonly WaveSpawn[] /* sorted by offset */;
  hpScale;
  clearBonus;
  kind;
}
interface WaveSpawn {
  offset: number /* ticks after wave start */;
  enemy: number /* index */;
  path: number; /* -1 random */
}
interface WaveState {
  readonly waves: readonly CompiledWave[];
  readonly firstWaveDelayTicks;
  readonly breakTicks;
  readonly earlyCallBonusPerSecond;
  started: number; // waves started so far = current wave number (0 before the first)
  spawning: boolean; // the current wave still has entries to spawn
  activeStartTick: number;
  cursor: number;
  nextStartTick: number; // tick the next wave starts by itself; -1 while spawning or when none is left
  readonly alive: Int32Array; // living enemies per wave number
  readonly cleared: Uint8Array;
  clearedCount: number;
}
function startNextWave(world, calledEarly: boolean): void; // used by WaveSpawner and CallNextWave
```

`world.waves: WaveState` (replaces `world.spawns`). Enemy records carry `wave` (their wave number).

### WaveSpawnerSystem, per tick, in this order

1. **Clear check:** for each started, uncleared wave `w` that has finished spawning (`w < started` or not
   `spawning`) with `alive[w] = 0`: mark cleared, `money += clearBonus`, `score += 25 × w`, emit `WaveCleared`.
   When every wave is cleared: `status = 'won'`, emit `GameWon` (once).
2. **Auto start:** if not spawning, `nextStartTick ≥ 0` and `tick ≥ nextStartTick`: `startNextWave(calledEarly=false)`.
3. **Spawn:** while the cursor's entry is due (`activeStartTick + offset ≤ tick`), spawn it with `hpScale` and `wave`
   (`alive[wave]++`). Path −1 → seeded RNG. A full store skips the enemy (it still counts as spawned).
   After the last entry: `spawning = false`; `nextStartTick = tick + breakTicks` if waves remain, else −1.

`startNextWave`: `started++`, `activeStartTick = tick`, `cursor = 0`, `spawning = true`, `nextStartTick = −1`, emit
`WaveStarted { wave, calledEarly, earlyBonus }`. Called early: `earlyBonus = floor(max(0, nextStartTick − tick) / 60
× earlyCallBonusPerSecond)` is paid.

Cleanup decrements `alive[e.wave]` when it removes a dead enemy (killed or leaked). Split children inherit the
parent's wave and increment `alive`.

`GameLost.wave` = `waves.started`.

## Invariants

1. Waves start in order, each exactly once; at most one wave spawns at a time.
2. A wave is cleared at most once, only after it has finished spawning and none of its enemies are alive.
3. `status = 'won'` iff every wave is cleared and the game was not lost first; `GameWon` emitted once.
4. `alive[w]` equals the number of living enemies with `wave = w` (checked after each tick in tests).
5. Deterministic: wave timing depends only on ticks, commands and the seeded RNG.

## Edge cases

| Case                                                | Expected behavior                                |
| --------------------------------------------------- | ------------------------------------------------ |
| `CallNextWave` while the current wave spawns        | rejected `wave-spawning`                         |
| `CallNextWave` after the last wave started          | rejected `no-more-waves`                         |
| `CallNextWave` before wave 1                        | starts wave 1 now, bonus for the remaining delay |
| Last enemy leaks and health hits 0                  | `lost` wins over clear (status frozen first)     |
| Waves overlap (next starts before previous cleared) | allowed; clear detection is per wave             |

## Performance budget

O(spawns due) per tick plus O(started waves) for the clear check (≤ 50). n/a for stress.

## Tests

| Test                                                                                                                             | Kind | File                       |
| -------------------------------------------------------------------------------------------------------------------------------- | ---- | -------------------------- |
| auto start timing, spawn offsets, hp scale, alive counts, clear once, bonus, victory, early call bonus/rejections, GameLost wave | unit | `tests/core/waves.test.ts` |

## Open questions

- None.

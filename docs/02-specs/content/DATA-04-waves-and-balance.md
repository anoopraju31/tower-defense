# DATA-04: Waves and balance

- **ID:** DATA-04
- **Status:** Accepted (generator constants tuned in 3.6)
- **Implements requirements:** F2, F18, Q5
- **Built in step(s):** 3.5 (generator), 3.6 (balance)
- **Related:** SIM-09 (runtime), SIM-10 (bonuses), DATA-03

## Purpose

Fifty-plus waves that get harder steadily, with recognizable special waves, generated from a few constants instead
of 50 hand-written tables, and checked for balance by bots playing the real simulation.

## Contract

```ts
// src/core/content/types.ts (raw), resolved into CompiledWave[] by buildContent (DATA-01).
interface WaveGroupDef {
  enemy: EnemyTypeId;
  count: number;
  intervalTicks: number;
  delayTicks: number;
  path?: number; /* -1 = random */
}
interface WaveDef {
  groups: WaveGroupDef[];
  hpScale: number;
  clearBonus: number;
  kind: 'normal' | 'swarm' | 'armored' | 'boss';
}
interface WaveSetDef {
  firstWaveDelayTicks: number;
  breakTicks: number;
  earlyCallBonusPerSecond: number;
  waves: WaveDef[];
}

// src/data/content/waves.ts
function generateWaves(params?: Partial<WaveGeneratorParams>): WaveSetDef; // pure, deterministic, no RNG
```

### Generator rules

- **Budget** (threat points) for wave `w` (1-based): `budget(w) = round(base × growth^(w−1) + linear × w)`.
  Each enemy has a threat cost (`THREAT` table in `waves.ts`); a group's count is `floor(share / threat)`, min 1.
- **HP scale:** `hpScale(w) = hpGrowth^(w−1)`, applied to every enemy spawned by the wave (SIM-09). Rewards do not
  scale; wave clear bonuses grow instead (SIM-10).
- **Unlocks:** grunt from wave 1, runner 3, tank 6, swarmer 8, splitter 12.
- **Special waves:** every 10th wave is a **boss** wave (boss count `w / 10`, plus escorts); other multiples of 5
  alternate **swarm** (mostly swarmers/runners) and **armored** (mostly tanks) waves. All others are **normal**.
- **Groups** within a wave start one after another (`delayTicks` = previous group's end + a short gap).
- **Normal waves** contain every unlocked enemy; a rotating _theme_ enemy (`unlocked[w mod n]`) gets triple weight.
- **Paths:** random per enemy (seeded RNG), so both lanes see pressure. The generator does not know the map; fixed
  paths (`path ≥ 0`) are supported by the schema for hand-made waves.

## Invariants

1. ≥ 50 waves (F2), each with ≥ 1 enemy.
2. **Progressive difficulty (F18):** `budget(w)` is strictly increasing; the wave's **threat**
   (`Σ count × THREAT × hpScale`, the generator's difficulty measure) never decreases from one normal wave to the next;
   **effective hp** (`Σ count × hp × hpScale`, split children included) is higher in every 5-wave window than in the
   previous one, and highest at wave 50. (Raw effective hp alone may dip slightly on a runner-themed wave, which trades
   hp for speed; that is why threat is the per-wave measure.)
3. The generator is deterministic: same params → identical `WaveSetDef`.

## Balance criteria (Q5), checked by bots in `tests/balance/`

Bots play the **real** simulation headlessly through the CommandBus (no cheating, no world mutation):

| Bot             | Plan                                                                                          | Expected        |
| --------------- | --------------------------------------------------------------------------------------------- | --------------- |
| **A: balanced** | mixed tower types on high-coverage tiles, upgrades, calls waves early when the field is empty | wins all waves  |
| **B: naive**    | rapid towers only, never upgrades, at most 6 towers                                           | loses before 30 |

"Not trivial": bot A must not finish with full health **or** bot B must lose before wave 30. Both are asserted, plus
bot A's first damage must come at wave 30 or later (difficulty rises over the campaign, not front-loaded).

### Balance results (measured 2026-12-06, step 3.6, `tests/balance/balance.test.ts`)

Headless runs of the shipped game (meadow map, `DEFAULT_WORLD_CONFIG`: 200 gold, 20 health). Game time assumes 60 ticks/s.

| Seed | Bot A result | A health left | A first damage (wave) | A towers | A score | Game time | Bot B result |
| ---- | ------------ | ------------- | --------------------- | -------- | ------- | --------- | ------------ |
| 1    | won, 50/50   | 5             | 50                    | 130      | 92,457  | 38.8 min  | lost at 6    |
| 2    | won, 50/50   | 5             | 50                    | 130      | 92,457  | 38.8 min  | lost at 6    |
| 3    | won, 50/50   | 5             | 50                    | 130      | 92,457  | 38.8 min  | lost at 5    |

Tuning history (3.6): the first pass (hp growth 1.045, boss 1800 hp / leak 10, rewards 5/4/15/1/8/150) let bot A win
with full health and 177 towers, then any higher hp growth turned wave 50 into a coin flip because two boss leaks
ended the game. Fixes: lower kill rewards and clear bonuses (less income), boss hp 800 and leak 5 (a leak hurts but is
not fatal), hp growth 1.085 (late waves bite), boss threat 35 (matches its new hp, so wave 50 keeps the highest
effective hp) with tank/grunt escorts. Honest caveats: (1) bot A places towers optimally by path coverage, so the
mid-game is comfortable for it and its only damage is on the final boss wave; people will feel pressure earlier.
(2) The margin is one boss: bot A ends at 5 health and a boss leak costs 5. Revisit with playtesting in 7.x.

## Edge cases

| Case                                        | Expected behavior          |
| ------------------------------------------- | -------------------------- |
| Group share smaller than one enemy's threat | group still spawns 1 enemy |

## Performance budget

Generation at boot: < 1 ms. n/a otherwise.

## Tests

| Test                                                                       | Kind              | File                            |
| -------------------------------------------------------------------------- | ----------------- | ------------------------------- |
| ≥ 50 waves, monotonic budget, effective hp, boss every 10th, deterministic | unit              | `tests/core/waves.test.ts`      |
| bot A wins, bot B loses (seeded, full 50 waves)                            | headless scenario | `tests/balance/balance.test.ts` |

## Open questions

- None.

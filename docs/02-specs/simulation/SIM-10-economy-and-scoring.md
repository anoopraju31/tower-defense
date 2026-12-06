# SIM-10: Economy and scoring

- **ID:** SIM-10
- **Status:** Accepted (3.5 bonuses; 3.6 balance)
- **Implements requirements:** F9, F10, F11, F12
- **Built in step(s):** 1.7, 1.8 (core rules), 3.5–3.6 (bonuses, balance)
- **Related:** SIM-07, APP-02, DATA-04

## Purpose

Define money, health, and score: where they start, what changes them, and the sell rule.

## Contract

`world.economy = { money, health, score }`, initial values from `WorldConfig`:
`startingMoney`, `startingHealth`, `sellRefundPercent` (integer, default 70).

| Change        | Rule                                                                     | Where  |
| ------------- | ------------------------------------------------------------------------ | ------ |
| Place tower   | `money −= tiers[0].cost`; `invested = cost`                              | APP-02 |
| Upgrade tower | `money −= tiers[tier].cost`; `invested += cost`                          | APP-02 |
| Sell tower    | `money += floor(invested × sellRefundPercent / 100)` (integer math)      | APP-02 |
| Kill          | `money += reward`; `score += score` (per enemy type)                     | SIM-07 |
| Leak          | `health −= leakDamage` (min 0)                                           | SIM-07 |
| Wave clear    | `money += wave.clearBonus`; `score += 25 × waveNumber`                   | SIM-09 |
| Early call    | `money += floor(remainingCountdownTicks / 60 × earlyCallBonusPerSecond)` | SIM-09 |

## Invariants

1. `money ≥ 0` always (commands that would make it negative are rejected).
2. `0 ≤ health ≤ startingHealth`.
3. `score` never decreases.
4. All values are integers (content values are validated as integers in 3.1).

> **Change (step 1.8):** the ratio was a float `sellRefundRatio = 0.7`; `90 × 0.7 = 62.999…` floored to 62.
> It is now an integer percentage so refunds are exact. Logged in `change-log.md`.

## Edge cases

| Case                                  | Expected behavior                                          |
| ------------------------------------- | ---------------------------------------------------------- |
| Sell on the tick it was placed        | full `floor(cost × ratio)` refund (no special case)        |
| Kill reward on the tick health hits 0 | world freezes after that tick; the reward is still counted |

## Performance budget

n/a.

## Tests

Covered by `tests/core/combat.test.ts` and `tests/core/commands.test.ts`.

## Open questions

- None. (Interest was considered in 3.6 and not added: clear bonuses plus early-call bonuses gave enough economic choice.)

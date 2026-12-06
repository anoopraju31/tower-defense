# ADR-006: Player actions as Commands, core outputs as Events

- **Status:** Accepted
- **Date:** 2026-12-06
- **Related specs:** APP-02, SIM-11

## Context

UI must never mutate the world directly (testability, determinism, replays). The core must not know about the DOM, yet
the HUD, audio, and effects need to react to what happens in the simulation.

## Options considered

| Option                           | Pros                                                                          | Cons                                              |
| -------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------- |
| UI calls world methods           | Short                                                                         | UI and sim coupled; mutations mid-tick; no replay |
| Observable world state (proxies) | Automatic UI updates                                                          | Hidden costs in hot paths; allocation             |
| **Commands in, Events out**      | Single mutation path; replayable; UI fully decoupled; validation in one place | A little boilerplate per action                   |

## Decision

- **Commands** (`PlaceTower`, `UpgradeTower`, `SellTower`, `SetTargetingMode`, `CallNextWave`) are plain data. The UI
  sends them to the `CommandBus`. The bus validates them against current state (for immediate UI feedback) and enqueues
  them. They are **applied at the start of the next tick**, in arrival order, and re-validated there.
  Each applied command is logged with its tick number, giving a replay log.
- **Events** (`TowerPlaced`, `EnemyKilled`, `EnemyLeaked`, `WaveStarted`, `GameOver`, ...) are emitted by the core into an
  event queue during ticks. The app flushes the queue once per frame to subscribers (HUD dirty flags, audio, effects).

## Consequences

- Positive: deterministic replays (seed + command log); headless tests issue the same commands the UI does.
- Positive: UI updates are batched once per frame, regardless of how many ticks ran.
- Negative: up to one tick (16.7 ms of sim time) between click and world change. Acceptable, and the UI shows optimistic
  feedback (placement ghost) immediately.
- Negative: event objects allocate. Baseline accepts this; Phase 6 may pool them if the soak shows churn.

## Verification

Command tests (APP-02); replay determinism test (SIM-11).

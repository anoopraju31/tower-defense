# APP-02: Commands and events

- **ID:** APP-02
- **Status:** Accepted
- **Implements requirements:** F7, F8, F9, and the "UI never mutates the world" rule
- **Built in step(s):** 1.8
- **Related:** ADR-006, SIM-10, SIM-11, `ports/commands.ts`, `ports/events.ts`

## Purpose

The only way a player changes the world, and the only way the outside learns what happened.

## Contract

### Core (`src/core/commands/`)

```ts
validateCommand(world, command): CommandResult          // pure, no mutation
applyCommand(world, command): CommandResult             // re-validates, mutates, emits events
class CommandQueue { constructor(capacity = 256); push(cmd): boolean; drain(fn) }
```

`Simulation.submit(cmd)`: `status !== 'playing'` → `not-playing`; else validate; if ok, enqueue (`queue-full` when at
capacity). `Simulation.step()` applies queued commands in FIFO order before the pipeline, logging each applied one with
the tick it took effect on.

### Validation rules

| Command            | Rejections (checked in this order)                                                                                | Effect                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `PlaceTower`       | `unknown-tower-type`, `out-of-bounds`, `tile-not-buildable`, `tile-occupied`, `insufficient-funds`, `tower-limit` | create tower at tile center with tier 1 stats; `towerAt` set; money −cost; `TowerPlaced`  |
| `UpgradeTower`     | `unknown-tower`, `max-tier`, `insufficient-funds`                                                                 | stats ← next tier; money −cost; `invested += cost`; `TowerUpgraded`                       |
| `SellTower`        | `unknown-tower`                                                                                                   | refund (SIM-10); tower removed; tile freed; `TowerSold`                                   |
| `SetTargetingMode` | `unknown-tower`                                                                                                   | `tower.mode = mode` (no event)                                                            |
| `CallNextWave`     | `no-more-waves`, `wave-spawning` (3.5)                                                                            | start the next wave now; early bonus (SIM-09/SIM-10); `WaveStarted { calledEarly: true }` |

Commands validated OK at submit time can still be rejected at apply time (for example, two placements on the same tile
in one frame); the result of `applyCommand` is recorded and rejected commands are not logged.

### Events

`EventQueue` (`src/core/world/event-queue.ts`) implements `EventSink`; it buffers events during ticks. The app's
`EventBus` (`src/app/events/event-bus.ts`) implements `EventSource` and `flush(queue)` delivers buffered events to
subscribers once per frame, in emission order.

### App

`CommandBus` (`src/app/commands/command-bus.ts`) implements `CommandSink`: forwards to `Simulation.submit` and
remembers the last rejection for UI feedback (Phase 4).

## Invariants

1. The world changes only inside `Simulation.step` (commands + pipeline).
2. FIFO: commands apply in submission order.
3. `log` contains exactly the applied commands with their effective tick.
4. Every successful place/upgrade/sell emits exactly one event; rejections emit none.
5. Events are delivered once, in order; handlers never run mid-tick.

## Edge cases

| Case                                            | Expected behavior                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------- |
| Two `PlaceTower` on the same tile before a tick | first applies; second rejected at apply time with `tile-occupied` |
| Sell a tower whose projectiles are in flight    | projectiles continue and can still hit                            |
| Upgrade then sell before tick                   | both apply in order; refund includes the upgrade                  |
| Subscriber unsubscribes during flush            | stops receiving from the next event on                            |

## Performance budget

Commands are rare (player speed); not a hot path. Event allocation accepted in the baseline (ADR-006).

## Tests

| Test                                                                             | Kind | File                            |
| -------------------------------------------------------------------------------- | ---- | ------------------------------- |
| every rejection reason, every effect, events, apply-time revalidation, FIFO, log | unit | `tests/core/commands.test.ts`   |
| EventBus subscribe/flush/unsubscribe/order                                       | unit | `tests/app/event-bus.test.ts`   |
| CommandBus forwards and records last rejection                                   | unit | `tests/app/command-bus.test.ts` |

## Open questions

- None.

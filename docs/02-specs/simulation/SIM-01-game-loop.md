# SIM-01: Game loop

- **ID:** SIM-01
- **Status:** Accepted
- **Implements requirements:** F15 (pause), F17 (speed), P7 (refresh-rate consistency), P8 (one loop)
- **Built in step(s):** 1.1
- **Related:** ADR-002, SIM-04, SIM-11, RND-06

## Purpose

Drive the simulation at a fixed 60 Hz regardless of display refresh rate, with pause and speed control, from a single
`requestAnimationFrame` loop. Tell the renderer how far between ticks the current frame is (`alpha`).

## Contract

`src/core/constants.ts`: `SIM_HZ = 60`, `SIM_DT = 1 / 60` (seconds), `TICK_MS = 1000 / 60`.

`src/app/loop/game-loop.ts`:

```ts
new GameLoop({ scheduler: FrameScheduler, onTick: () => void, onFrame: (alpha: number, info: FrameInfo) => void,
               maxStepsPerFrame = 8, maxFrameMs = 250 })
start(); stop(); readonly running: boolean
speed: number            // setter validates: one of GAME_SPEEDS = [0.5, 1, 2, 3] or any finite value in (0, 8]
paused: boolean
stepOnce(): void          // debug/tests: run exactly one tick while paused
readonly totalTicks: number
```

`FrameInfo` (reused object, mutated each frame): `frameMs` (raw elapsed), `ticks` (ticks run this frame),
`droppedMs` (sim time discarded this frame by the caps), `alpha`.

Adapters of `FrameScheduler`: `RafScheduler` (`src/app/loop`, the only module that calls `requestAnimationFrame`),
`ManualScheduler` (`src/adapters/scheduler`, tests and refresh-rate emulation).

## Algorithm (per frame, timestamp `t` ms from the scheduler)

1. First frame: `last = t`; no time is added.
2. `elapsed = min(t - last, maxFrameMs)`; `last = t`. Time beyond `maxFrameMs` counts as dropped.
3. If not paused: `accumulator += elapsed * speed`.
4. While `accumulator >= TICK_MS - EPSILON` and `steps < maxStepsPerFrame`: `onTick()`, `accumulator -= TICK_MS`, `steps++`.
   `EPSILON = 1e-6 ms` absorbs floating-point error so that 2 frames of 8.333… ms make exactly 1 tick.
5. If the step cap was hit and `accumulator >= TICK_MS`, discard whole ticks so that `accumulator < TICK_MS`, and add them to `droppedMs`.
6. `accumulator = max(accumulator, 0)`; `alpha = accumulator / TICK_MS` (in [0, 1)).
7. `onFrame(alpha, info)`; request the next frame.

## Invariants

1. Exactly one scheduled frame callback is pending while running; zero after `stop()`.
2. Over any span of frames, ticks run = floor(total scaled time / TICK_MS) ± 1, until a cap engages.
3. The same simulated duration produces the same number of ticks at 60, 120, and 144 Hz.
4. While paused, `onTick` is never called by frames; `onFrame` still runs (with frozen alpha), so the UI stays live.
5. `speed` scales elapsed time only; `SIM_DT` never changes.
6. Ticks per frame never exceed `maxStepsPerFrame`; excess time is dropped and reported, never accumulated forever.

## Edge cases

| Case                                      | Expected behavior                                                           |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| Tab hidden for 10 s, then visible         | `elapsed` clamped to 250 ms; at most `maxStepsPerFrame` ticks; rest dropped |
| Timestamp goes backwards                  | treated as `elapsed = 0`                                                    |
| `start()` twice                           | no-op (still one pending callback)                                          |
| `stop()` then `start()`                   | resets `last` (no time jump) and keeps the accumulator                      |
| speed set to 0, NaN, or negative          | throws `RangeError` (programmer error)                                      |
| `stepOnce()` while running and not paused | runs one extra tick immediately                                             |

## Performance budget

Loop overhead < 0.05 ms per frame. No allocation per frame (FrameInfo is reused).

## Tests

| Test                                    | Kind | File                          |
| --------------------------------------- | ---- | ----------------------------- |
| 60/120/144 Hz → same tick count for 2 s | unit | `tests/app/game-loop.test.ts` |
| pause stops ticks, keeps frames         | unit | same                          |
| speed 2x → 2x ticks                     | unit | same                          |
| step cap and dropped time               | unit | same                          |
| clamp on long frame, backwards time     | unit | same                          |
| alpha in [0,1) and correct fraction     | unit | same                          |
| single pending callback, stop cancels   | unit | same                          |

## Open questions

- None.

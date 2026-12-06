# ADR-002: Single rAF loop with fixed 60 Hz timestep and interpolation

- **Status:** Accepted
- **Date:** 2026-12-06
- **Related specs:** SIM-01, SIM-11, RND-06

## Context

The brief requires consistent behavior across refresh rates (60/120/144 Hz), speed controls, pause, and "no timer or
animation loop per entity". Benchmarks must be reproducible.

## Options considered

| Option                                      | Pros                                                        | Cons                                                                                       |
| ------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Variable `dt` per frame                     | Simple                                                      | Outcomes depend on frame rate (tunnelling, different cooldown rounding); non-deterministic |
| `setInterval` sim + rAF render              | Decoupled                                                   | Two loops; timer drift; throttled in background tabs                                       |
| **Fixed timestep + accumulator in one rAF** | Deterministic, refresh-rate independent, speed = more ticks | Needs interpolation for smooth rendering; needs a max-steps cap                            |

## Decision

One `requestAnimationFrame` loop (behind the `FrameScheduler` port). Each frame adds `min(elapsed, MAX_FRAME_MS) × speed`
to an accumulator and runs ticks of `SIM_DT = 1/60 s` while the accumulator allows, up to `MAX_STEPS_PER_FRAME`.
Leftover time becomes `alpha` for render interpolation. Pause adds no time. Game speed never changes `SIM_DT`.

## Consequences

- Positive: same tick sequence on any display; headless tests drive the loop with a manual scheduler and fake clock.
- Positive: game speed 3x is just "up to 3 ticks per 60 Hz frame", so it is stress-tested by the same code.
- Negative: renderer must keep previous positions (prev/current) for interpolation (RND-06).
- Negative: under heavy load the max-steps cap drops sim time (game slows down rather than spiralling). This is counted
  and shown in the PerfOverlay so it is never hidden.

## Verification

Loop tests (SIM-01): 60/120/144 Hz schedulers produce the same tick count for the same simulated duration; replay with the
same seed and commands yields the same world hash (SIM-11, step 8.2).

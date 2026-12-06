# RND-06: Render interpolation

- **ID:** RND-06
- **Status:** Accepted
- **Implements requirements:** Q3 (smooth animation), P7
- **Built in step(s):** 2.1
- **Related:** SIM-01, ADR-002

## Purpose

The simulation runs at 60 Hz, the display at 60–144+ Hz and at any game speed. Drawing raw tick positions would stutter
(several frames show the same tick on a 144 Hz display). Renderers blend between the last two ticks instead.

## Contract

- Systems store `prevX/prevY` before moving an entity each tick (SIM-07). Spawned entities start with `prev = current`.
- The loop passes `alpha = accumulator / TICK_MS ∈ [0, 1)` (SIM-01).
- Renderers draw at `lerp(prev, current, alpha)` (`src/render/interpolate.ts`).
- Towers do not move; their barrel aims at the interpolated target position.

This shows the world up to one tick (16.7 ms) behind the newest simulated state, which is the standard trade for
smoothness and is invisible at these speeds.

## Invariants

1. `alpha = 0` draws `prev`; `alpha → 1` approaches `current`.
2. A static entity (`prev = current`) draws at the same place for every alpha.
3. Paused: alpha is frozen, so the image is still.

## Edge cases

| Case                            | Expected behavior                                    |
| ------------------------------- | ---------------------------------------------------- |
| Entity spawned this tick        | `prev = current`: no streak from (0,0)               |
| Projectile snapped onto target  | interpolates from its last position: no visible jump |
| Many ticks per frame (3x speed) | blends between the last two ticks only               |

## Performance budget

Two multiply-adds per axis per entity.

## Tests

| Test                                               | Kind | File                                           |
| -------------------------------------------------- | ---- | ---------------------------------------------- |
| lerp values; renderer draws interpolated positions | unit | `tests/render/canvas2d-baseline.test.ts`       |
| spawn sets prev = current                          | unit | `tests/core/enemy-movement.test.ts` (existing) |

## Open questions

- None.

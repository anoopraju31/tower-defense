# ADR-005: Renderer staging — Canvas2D baseline → Canvas2D optimized → WebGL2 instancing

- **Status:** Accepted
- **Date:** 2026-12-06
- **Related specs:** RND-01..07, PERF-05

## Context

Drawing 6,000+ moving objects plus a large map at 60 FPS. The demo must show the naive renderer failing and each
rendering optimization separately. The brief requires render cost independent of off-screen objects.

## Options considered

| Option                                                 | Pros                                                                 | Cons                                                                |
| ------------------------------------------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Go straight to WebGL2                                  | Highest ceiling                                                      | No visible "before"; can't attribute gains to individual techniques |
| Canvas2D only                                          | Simple, universal                                                    | CPU-bound fill/path costs cap out around a few thousand sprites     |
| **Staged: three renderers behind one `Renderer` port** | Each stage is a measurable before/after; Canvas2D remains a fallback | Three renderers to maintain                                         |

## Decision

1. `canvas2d` (baseline, 2.1): redraw the whole map each frame; one `beginPath/arc/fill` per entity; no culling.
2. `canvas2d-opt` (6.5): pre-rendered static map layer; sprite atlas with `drawImage`; grouped by type to minimize
   state changes; viewport culling via the spatial index; DPR-aware backing store.
3. `webgl2` (6.6): one instanced draw call per entity type, instance data streamed from SoA arrays; falls back to
   `canvas2d-opt` if WebGL2 is unavailable or the context is lost.

All three read the same read-only `RenderView` and receive `alpha` for interpolation. Flag: `renderer`, hot-swappable.

## Consequences

- Positive: three clear data points in NUMBERS.md and live toggles for the video.
- Negative: visual parity must be maintained; a shared palette and sprite definitions (UI-04) keep them consistent.

## Verification

NUMBERS.md rows for 6.5 and 6.6; off-screen test (P6): identical frame cost with 0 vs 5,000 off-screen enemies.

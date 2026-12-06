# Roadmap

Each step = one feature = one commit group / PR titled with its step number. At every **gate**, work stops for human review.
Specs are written just before the phase that implements them (see "Specs written" per phase).

Status: ✅ done · 🔄 in progress · ⏳ not started

## Phase 0 — Foundation ✅

Specs written: brief, matrix, glossary, architecture, ADR-000..006, standards, templates, AGENTS.md.

| Step | Feature                                                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1  | Scaffold (Vite + TS strict; `core/ app/ render/ ui/ data/` + `adapters/ composition/`; ESLint, Prettier, Vitest)                                        |
| 0.2  | Core contracts, interfaces only (System, Renderer, SpatialIndex, TargetingStrategy, EntityStore, Clock, Rng, Metrics, FrameScheduler, commands, events) |
| 0.3  | Composition root + feature-flag registry (URL params)                                                                                                   |

**Gate:** builds, deploys an empty page, Phase 0 docs exist, interfaces reviewed.

## Phase 1 — Simulation core (naive, headless) ✅ (gate accepted 2026-12-06)

Specs written: SIM-01..07, SIM-11, APP-02 (and SIM-10 core parts).

| Step | Feature                                                                                              |
| ---- | ---------------------------------------------------------------------------------------------------- |
| 1.1  | Game loop (single rAF, fixed timestep, max-steps cap, speed multiplier, pause)                       |
| 1.2  | World and entities (EntityStore, object-based implementation, ID allocation/removal)                 |
| 1.3  | Map and paths (map format, polyline + cumulative distances, position-from-progress, multiple spawns) |
| 1.4  | Enemy movement (advance, base reached, leak damage)                                                  |
| 1.5  | BruteForceIndex                                                                                      |
| 1.6  | Targeting (range via index; first, last, strongest, closest)                                         |
| 1.7  | Combat (cooldown/firing, homing projectiles, collision/damage, death/reward/score)                   |
| 1.8  | Command bus (PlaceTower, UpgradeTower, SellTower; validation; events)                                |

**Gate:** deterministic headless scripted scenarios pass from a seed, no rendering.

## Phase 2 — Naive rendering and input 🔄 (steps done; awaiting gate review)

Specs written: RND-01, RND-02, RND-05, RND-06, APP-03.

| Step | Feature                                                                       |
| ---- | ----------------------------------------------------------------------------- |
| 2.1  | Canvas2D baseline (map every frame, one draw per entity, alpha interpolation) |
| 2.2  | Camera (pan/zoom, transforms, resize, DPR)                                    |
| 2.3  | Input (pointer/keyboard abstraction, hover and placement preview, selection)  |

**Gate:** towers visibly shoot enemies on screen.

## Phase 3 — Gameplay content (data-driven) ⏳

Specs written: DATA-01..04, SIM-08, SIM-09, SIM-10.

| Step | Feature                                                                                              |
| ---- | ---------------------------------------------------------------------------------------------------- |
| 3.1  | Config schemas + validation at load                                                                  |
| 3.2  | Towers via AttackBehavior: rapid, splash, slow aura/beam, sniper (armor piercing); tiers; sell rules |
| 3.3  | Enemies: grunt, runner, tank, swarmer, splitter, boss                                                |
| 3.4  | Status effects (slow, burn, stacking)                                                                |
| 3.5  | Waves: schedule, WaveGenerator curve for 50+ waves, special/boss waves, early-call bonus             |
| 3.6  | Economy and balance (auto-play bot: wave 50 winnable, not trivial)                                   |

**Gate:** full 50-wave game completable and balanced, verified by bot and by hand.

## Phase 4 — Game flow and UI ⏳

Specs written: APP-01, UI-01..04.

| Step | Feature                                                                           |
| ---- | --------------------------------------------------------------------------------- |
| 4.1  | State machine (Menu, Playing, Paused, Victory, GameOver; restart with full reset) |
| 4.2  | HUD (health, currency, score, wave; dirty flags)                                  |
| 4.3  | Build and tower panels                                                            |
| 4.4  | Controls (pause, restart, speed + hotkeys)                                        |
| 4.5  | Overlays (victory, game over with summary)                                        |

**Gate:** complete player experience from menu to end screen.

## Phase 5 — Measurement harness and baseline ⏳

Specs written: PERF-01..04 (before the phase), PERF-05 draft.

| Step | Feature                                                                                |
| ---- | -------------------------------------------------------------------------------------- |
| 5.1  | PerfOverlay (ring buffer; FPS, p95, % > 33 ms, counts, per-system timings)             |
| 5.2  | Deterministic stress scenario (5,000 / 100 / 1,000, seeded)                            |
| 5.3  | Ramp tests (enemies, towers, projectiles separately)                                   |
| 5.4  | Headless benchmark runner (Playwright; warm-up + measurement windows; NUMBERS.md rows) |
| 5.5  | Baseline capture (breaking points)                                                     |

**Gate:** baseline numbers reproducible across three runs within small variance.

## Phase 6 — Optimization ladder ⏳

Specs written: PERF-05 final, RND-03, RND-04, RND-07.

| Step | Feature                                                                  | Flag                    |
| ---- | ------------------------------------------------------------------------ | ----------------------- |
| 6.1  | SoA typed-array stores, swap-remove, free lists, no per-frame allocation | `store`                 |
| 6.2  | Uniform grid spatial index                                               | `index`                 |
| 6.3  | Staggered retargeting, sticky targets                                    | `targeting`             |
| 6.4  | Projectile cost: own-target homing; AoE via grid                         | `projectiles`           |
| 6.5  | Canvas2D optimized (static layer, atlas, batching, culling, DPR)         | `renderer=canvas2d-opt` |
| 6.6  | WebGL2 instancing with Canvas2D fallback                                 | `renderer=webgl2`       |
| 6.7  | Effects budget (ring buffers, adaptive caps)                             | `effects`               |
| 6.8  | OPTIONAL worker/shared-buffer sim, only if targets unmet                 | `worker`                |

**Gate:** stress scenario meets 45 FPS at p95 and < 5% frames over 33 ms, evidenced in NUMBERS.md.

## Phase 7 — Polish ⏳

7.1 visual feedback · 7.2 audio (pooled voices) · 7.3 presentation · 7.4 QoL and settings.
**Gate:** a fresh player completes the game unaided; benchmark shows no regression.

## Phase 8 — Verification, docs, delivery ⏳

Specs written: PERF-06; delivery docs.
8.1 memory soak · 8.2 refresh-rate consistency · 8.3 README + final NUMBERS.md · 8.4 deployment + smoke test ·
8.5 demo-video script and checklist.
**Gate:** full requirements-matrix checklist run against every brief requirement.

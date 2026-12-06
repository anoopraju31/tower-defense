# Requirements matrix

Every requirement in `task-brief.md` maps to the spec that defines it, the step that builds it, and the test or measurement
that proves it. A requirement is **Met** only when the Evidence column points at a passing test or a recorded measurement.

Status values: `Planned` (spec not written yet), `Specified` (spec written), `Built` (code merged, evidence missing),
`Met` (evidence exists), `Pending measurement` (harness exists, browser run outstanding).

## Functional

| #   | Requirement                                    | Spec(s)         | Step(s)       | Test / evidence                                                                                                                                  | Status                        |
| --- | ---------------------------------------------- | --------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| F1  | Playable start to finish, no external services | UI-03, APP-01   | 4.1, 4.5, 8.4 | Bot full-run test; no network calls in build (8.4 smoke)                                                                                         | Planned                       |
| F2  | >= 50 waves                                    | SIM-09, DATA-04 | 3.5           | `tests/core/waves.test.ts` (generated campaign >= 50 waves; shipped content loads them); `tests/core/content-validation.test.ts` (minWaves rule) | Met                           |
| F3  | >= 3 meaningfully different tower types        | DATA-02, SIM-07 | 3.2           | `tests/core/catalog.test.ts` (distinct behaviors, tiers, piercing/slow/burn roles); `tests/core/attack-behaviors.test.ts`                        | Met                           |
| F4  | >= 4 meaningfully different enemy types        | DATA-03, SIM-08 | 3.3           | `tests/core/catalog.test.ts` (distinct trait sets, one boss, split children smaller); `tests/core/enemies.test.ts` (armor, split)                | Met                           |
| F5  | Towers auto-target and attack                  | SIM-06, SIM-07  | 1.6, 1.7      | `tests/core/targeting.test.ts`; `tests/core/combat.test.ts`; on screen: `tests/scenarios/showcase.test.ts` + Phase 2 gate screenshots            | Met (core + rendered)         |
| F6  | Enemies follow paths to the base               | SIM-03          | 1.3, 1.4      | `tests/core/path.test.ts`, `game-map.test.ts`, `enemy-movement.test.ts`                                                                          | Met (core)                    |
| F7  | Tower placement                                | APP-02, SIM-10  | 1.8, 2.3, 4.3 | `tests/core/commands.test.ts` PlaceTower suite                                                                                                   | Met (core); UI 2.3/4.3        |
| F8  | Upgrading                                      | APP-02, DATA-02 | 1.8, 3.2, 4.3 | `tests/core/commands.test.ts` upgrade tiers                                                                                                      | Met (core); UI 4.3            |
| F9  | Selling                                        | APP-02, SIM-10  | 1.8, 4.3      | `tests/core/commands.test.ts` sell refund                                                                                                        | Met (core); UI 4.3            |
| F10 | Player health                                  | SIM-10          | 1.4, 4.2      | `tests/core/enemy-movement.test.ts` leaks                                                                                                        | Met (core); HUD 4.2           |
| F11 | Currency                                       | SIM-10          | 1.7, 3.6      | `tests/core/combat.test.ts`; `tests/scenarios/phase1-scenarios.test.ts` reconciliation; `tests/balance/balance.test.ts` (economy tuned by bots)  | Met (core + balance); HUD 4.2 |
| F12 | Scoring                                        | SIM-10          | 1.7, 3.6      | `tests/core/combat.test.ts` kill pays once                                                                                                       | Met (core); HUD 4.2           |
| F13 | Victory                                        | APP-01, UI-03   | 4.1, 4.5      | `tests/core/waves.test.ts` (all waves cleared -> won, GameWon once, world frozen)                                                                | Met (core); overlay 4.5       |
| F14 | Game over                                      | APP-01, UI-03   | 4.1, 4.5      | `tests/scenarios/phase1-scenarios.test.ts` losing scenario                                                                                       | Met (core); overlay 4.5       |
| F15 | Pause                                          | SIM-01, APP-01  | 1.1, 4.4      | `tests/app/game-loop.test.ts` pause                                                                                                              | Met (loop); controls 4.4      |
| F16 | Restart                                        | APP-01          | 4.1, 4.4      | Restart test: world equals fresh world; heap check in soak                                                                                       | Planned                       |
| F17 | Game-speed controls                            | SIM-01          | 1.1, 4.4      | `tests/app/game-loop.test.ts` speed                                                                                                              | Met (loop); controls 4.4      |
| F18 | Difficulty increases progressively             | SIM-09, DATA-04 | 3.5, 3.6      | `tests/core/waves.test.ts` (budget, threat, effective-hp windows); `tests/balance/balance.test.ts` (bot A first damage at wave >= 30)            | Met                           |

## Performance

| #   | Requirement                                                           | Spec(s)                | Step(s)  | Test / evidence                                                                   | Status                    |
| --- | --------------------------------------------------------------------- | ---------------------- | -------- | --------------------------------------------------------------------------------- | ------------------------- |
| P1  | Stress: 5,000 enemies + 100 towers + 1,000 projectiles simultaneously | PERF-02                | 5.2      | Scenario test asserts counts held during window                                   | Planned                   |
| P2  | >= 45 FPS for 95% of frames                                           | PERF-01, PERF-03       | 5.4, 6.x | Benchmark runner p95 <= 22.2 ms, NUMBERS.md                                       | Planned                   |
| P3  | < 5% of frames over 33 ms                                             | PERF-01, PERF-03       | 5.4, 6.x | Benchmark runner, NUMBERS.md                                                      | Planned                   |
| P4  | Game stays interactive under stress                                   | PERF-01, APP-03        | 5.2, 6.x | Input-latency probe in benchmark (command -> event within N frames)               | Planned                   |
| P5  | Memory broadly stable over a 50-wave run                              | PERF-06                | 8.1      | Soak report: heap slope and max                                                   | Planned                   |
| P6  | Render cost independent of off-screen objects                         | RND-05, RND-03, RND-04 | 6.5, 6.6 | Benchmark: same on-screen count with 0 vs 5,000 off-screen enemies                | Planned                   |
| P7  | Consistent behavior across refresh rates                              | SIM-01, SIM-11, RND-06 | 1.1, 8.2 | `tests/scenarios/determinism.test.ts` 30/60/120/144 Hz → same hash                | Met headless; browser 8.2 |
| P8  | No per-entity timer or animation loop                                 | SIM-01, hot-path-rules | 1.1      | Timer lint rules + `tests/architecture/lint-rules.test.ts`; single `RafScheduler` | Met                       |

## Quality

| #   | Requirement           | Spec(s)       | Step(s)  | Test / evidence                                                                                                                 | Status                               |
| --- | --------------------- | ------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Q1  | Responsive controls   | APP-03, UI-02 | 2.3, 4.4 | `tests/app/input-controller.test.ts` (build/select/cancel/drag/zoom/key pan); manual checklist 8.x; latency probe 5.x           | Partial (input 2.3); latency pending |
| Q2  | Clear visual feedback | UI-04, RND-07 | 7.1      | Manual checklist, video                                                                                                         | Planned                              |
| Q3  | Smooth animation      | RND-06        | 2.1, 7.1 | `tests/render/canvas2d-baseline.test.ts` interpolation; benchmark pending                                                       | Partial (interpolation 2.1)          |
| Q4  | Readable state        | UI-01, UI-02  | 4.2, 4.3 | Manual checklist                                                                                                                | Planned                              |
| Q5  | Sensible balance      | DATA-04       | 3.6      | `tests/balance/balance.test.ts`: bot A wins 50/50 on seeds 1-3 (5 health left), bot B loses by wave 6; results table in DATA-04 | Met (bots); playtest 7.x             |
| Q6  | Polished presentation | UI-03, UI-04  | 7.3      | Manual checklist, fresh-player test                                                                                             | Planned                              |

## Deliverables

| #   | Requirement                                                              | Spec(s)            | Step(s)       | Test / evidence                                       | Status  |
| --- | ------------------------------------------------------------------------ | ------------------ | ------------- | ----------------------------------------------------- | ------- |
| D1  | Complete runnable project                                                | definition-of-done | 0.1, 8.4      | `npm ci && npm run build` in CI; live-link smoke test | Planned |
| D2  | README: architecture, rendering, bottlenecks, optimizations, measurement | —                  | 8.3           | Review checklist                                      | Planned |
| D3  | NUMBERS.md before/after for every optimization                           | PERF-03, PERF-05   | 5.4, 6.x, 8.3 | Each Phase 6 step adds a row from harness output      | Planned |
| D4  | Demo video prepared (script, checklist, live toggles)                    | PERF-04            | 8.5           | `docs/05-delivery/demo-video-script.md`, debug panel  | Planned |

## Engineering constraints (from the working instructions)

| #   | Constraint                                                 | Enforced by                                                                         | Status         |
| --- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------- |
| E1  | Core is pure: no DOM, canvas, wall clock                   | `tsconfig.core.json` (no DOM lib), ESLint `no-restricted-globals`, dependency test  | Met (0.1, 0.2) |
| E2  | No `Math.random` in core                                   | ESLint `no-restricted-properties`                                                   | Met (0.1)      |
| E3  | Core never imports app/render/ui/adapters/data/composition | ESLint `no-restricted-imports` + `tests/architecture/dependency-rules.test.ts`      | Met (0.1)      |
| E4  | No allocation patterns in hot-path files (Phase 6+)        | ESLint rules on `*.hot.ts` + `tests/architecture/lint-rules.test.ts`                | Met (0.1)      |
| E5  | Baseline implementations never deleted                     | Review checklist; flag registry test asserts baseline option exists for every flag  | Met (0.3)      |
| E6  | Single composition root                                    | Dependency test: only `src/composition/**` and `src/main.ts` import adapters/render | Met (0.1)      |

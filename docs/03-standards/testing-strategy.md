# Testing strategy

| Level             | What                                                                       | Tool                  | Where                         | Phase |
| ----------------- | -------------------------------------------------------------------------- | --------------------- | ----------------------------- | ----- |
| Architecture      | Dependency matrix, lint rules fire, core purity                            | Vitest + ESLint API   | `tests/architecture/`         | 0+    |
| Unit              | Pure functions: path lookup, RNG, flag parsing, validation                 | Vitest                | `tests/**` mirroring `src/**` | 0+    |
| Contract          | Same suite against every adapter of a port (brute vs grid, objects vs soa) | Vitest                | `tests/contracts/`            | 1+    |
| Headless scenario | Seeded world + scripted commands, run N ticks, assert outcome              | Vitest                | `tests/scenarios/`            | 1, 3  |
| Determinism       | Same seed + commands under different frame cadences → same world hash      | Vitest                | `tests/scenarios/`            | 1, 8  |
| Balance           | Auto-play bot plays 50 waves; win/lose bounds                              | Vitest (long, tagged) | `tests/balance/`              | 3     |
| Benchmark         | Browser frame times at fixed scenarios                                     | Playwright runner     | `bench/`                      | 5, 6  |
| Soak              | 50 waves at max speed, heap samples                                        | Playwright runner     | `bench/`                      | 8     |
| Manual            | Feel, readability, fresh-player run                                        | Checklist             | `docs/05-delivery/`           | 4, 7  |

## Rules

- Test names start with the spec ID: `describe('SIM-03 path lookup', ...)`.
- Simulation tests never touch the DOM and never sleep. Time advances by ticks.
- No snapshot tests of large structures; assert the invariant the spec names.
- Every bug fix adds a test that fails before the fix.
- Benchmarks are evidence, not unit tests: they produce numbers for NUMBERS.md and are never asserted in `npm test`.

## Commands

| Command             | Runs                                                               |
| ------------------- | ------------------------------------------------------------------ |
| `npm test`          | All Vitest suites except tagged long ones                          |
| `npm run lint`      | ESLint                                                             |
| `npm run typecheck` | `tsc` for the app and for core-only (`tsconfig.core.json`, no DOM) |
| `npm run check`     | format check + lint + typecheck + test + build                     |

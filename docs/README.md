# Documentation index

| Folder                                 | What                                                                                      | Read when              |
| -------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------- |
| [`00-brief/`](00-brief/)               | Verbatim task brief, requirements matrix (requirement → spec → step → evidence), glossary | First                  |
| [`01-architecture/`](01-architecture/) | Layers, dependency rules, ports and adapters, composition root, SOLID mapping, ADRs       | Before writing code    |
| [`02-specs/`](02-specs/)               | One spec per component, stable IDs, written just before the phase that builds it          | Before each step       |
| [`03-standards/`](03-standards/)       | Conventions, hot-path rules, testing, review checklist, definition of done, git/PR        | Always                 |
| [`04-process/`](04-process/)           | Roadmap, step and optimization-record templates, change log                               | Planning and reporting |
| `05-delivery/`                         | Demo-video script and checklist, submission checklist, deployment (Phase 8)               | Shipping               |

## Spec ID prefixes

| Prefix  | Area                                                        | Folder                  |
| ------- | ----------------------------------------------------------- | ----------------------- |
| SIM     | Simulation core                                             | `02-specs/simulation/`  |
| RND     | Rendering                                                   | `02-specs/rendering/`   |
| APP, UI | Application and UI                                          | `02-specs/app-and-ui/`  |
| DATA    | Content and config                                          | `02-specs/content/`     |
| PERF    | Budgets, scenarios, measurement, flags, optimizations, soak | `02-specs/performance/` |

## Planned specs and when they are written

| Spec                                                                                                                                                                                | Written before |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| SIM-01 game loop · SIM-02 world/stores · SIM-03 map/paths · SIM-04 pipeline · SIM-05 spatial index · SIM-06 targeting · SIM-07 combat · SIM-11 determinism · APP-02 commands/events | Phase 1        |
| RND-01 renderer contract · RND-02 Canvas2D baseline · RND-05 camera · RND-06 interpolation · APP-03 input                                                                           | Phase 2        |
| DATA-01..04 · SIM-08 status effects · SIM-09 waves · SIM-10 economy                                                                                                                 | Phase 3        |
| APP-01 state machine · UI-01..04                                                                                                                                                    | Phase 4        |
| PERF-01 budgets · PERF-02 stress · PERF-03 measurement · PERF-04 flags                                                                                                              | Phase 5        |
| PERF-05 ladder · RND-03 Canvas2D optimized · RND-04 WebGL2 · RND-07 effects                                                                                                         | Phase 6        |
| PERF-06 memory soak                                                                                                                                                                 | Phase 8        |

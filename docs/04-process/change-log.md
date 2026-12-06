# Change log

Records every deviation from a spec or architecture document and every change to a rule. Newest first.

| Date       | Step | Change                                                                                            | Docs updated               | Reason                                                                                                                                                         |
| ---------- | ---- | ------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-06 | 0.1  | Added `src/adapters/` and `src/composition/` alongside the brief's `core/ app/ render/ ui/ data/` | overview, dependency-rules | Non-render adapters (spatial indexes, RNG, metrics) need a home outside the core; the composition root must be the single module allowed to import everything. |
| 2026-12-06 | 0.1  | Ports live in `src/core/ports` (types only) instead of a separate top-level layer                 | overview, dependency-rules | Ports are the core's vocabulary; a separate folder would need to import core types, creating a cycle. "Types only" is lint-enforced.                           |
| 2026-12-06 | 0.2  | Added a `FrameScheduler` port (not in the brief's port list)                                      | ports-and-adapters         | Lets the single rAF loop run headless with a manual scheduler for loop and refresh-rate tests.                                                                 |

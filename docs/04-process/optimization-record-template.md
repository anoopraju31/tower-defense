# OPT-<step>: <Title>

> Copy to `docs/04-process/optimizations/OPT-6.x-<slug>.md`. Every number below must be pasted from harness output.

- **Step:** 6.x
- **Flag:** `<name>=<baseline>` → `<name>=<optimized>`
- **Specs:** <IDs>
- **Commit:** <sha>
- **Machine / browser:** <CPU, GPU, RAM, OS, browser + version, display Hz, power mode>

## Hypothesis

What is slow, why (cite profiler evidence or per-system timings from PerfOverlay), and what we expect to change.
Example: "TowerTargeting takes 14 ms/tick at 5,000 enemies because brute force does 500k distance checks. A uniform grid
should cut candidate checks to ~2k per tick and targeting time below 1 ms."

## Change

What was implemented, in a few bullet points. Link the files.

## Measurement

Protocol: PERF-03 (warm-up W s, measure M s, 3 runs, median reported). Scenario: <name, seed>.

| Metric                  | Before (run 1 / 2 / 3 → median) | After (run 1 / 2 / 3 → median) | Delta |
| ----------------------- | ------------------------------- | ------------------------------ | ----- |
| FPS median              |                                 |                                |       |
| p95 frame ms            |                                 |                                |       |
| % frames > 33 ms        |                                 |                                |       |
| Heap MB (end of window) |                                 |                                |       |
| <system> ms/tick        |                                 |                                |       |

Breaking point (ramp test), if relevant: before N → after M.

## Verdict

Kept / reverted / kept with caveats. Did the hypothesis hold? What is the next bottleneck?

## Demo notes

How to show it live: flag to toggle, what to point at in the PerfOverlay, expected visible effect.

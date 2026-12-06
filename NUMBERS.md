# NUMBERS

Every number in this file comes from the benchmark harness (PERF-03). Cells without a measurement say
**pending measurement**. Raw harness output is linked from each optimization record.

## Test machine

| Field                    | Value               |
| ------------------------ | ------------------- |
| CPU                      | pending measurement |
| GPU                      | pending measurement |
| RAM                      | pending measurement |
| OS                       | pending measurement |
| Browser                  | pending measurement |
| Display refresh          | pending measurement |
| Harness version / commit | pending measurement |

## Optimizations

Scenario: PERF-02 stress (5,000 enemies, 100 towers, 1,000 projectiles, seed fixed). Before = all flags at the previous
step's values; After = this step's flag on. Median of 3 runs.

| Optimization   | Flag        | Scenario | Metric                                    | Before              | After               | Delta | Commit | Date |
| -------------- | ----------- | -------- | ----------------------------------------- | ------------------- | ------------------- | ----- | ------ | ---- |
| 6.1 SoA stores | `store=soa` | stress   | FPS median / p95 ms / % > 33 ms / heap MB | pending measurement | pending measurement | —     | —      | —    |

## Breaking points

Load at which p95 frame time crosses 33 ms (ramp test, PERF-03). Other loads held at zero unless noted.

| Build                         | Max enemies         | Max towers          | Max projectiles     | Commit | Date |
| ----------------------------- | ------------------- | ------------------- | ------------------- | ------ | ---- |
| Baseline (all flags baseline) | pending measurement | pending measurement | pending measurement | —      | —    |
| Final (all flags optimized)   | pending measurement | pending measurement | pending measurement | —      | —    |

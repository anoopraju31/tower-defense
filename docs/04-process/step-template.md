# Step template

Use this structure for the start and end of every step (in the PR description and in the agent's report).

## Start of step

- **Step:** x.y — <name>
- **Specs implemented:** <IDs> (write them first if missing)
- **Acceptance criteria:**
  1. ...
  2. ...
- **Out of scope:** what this step deliberately does not do.

## End of step report

- **What changed:** files/modules, one line each.
- **Tests run:** commands and results (paste counts: `N passed`).
- **Benchmark delta:** measured numbers from the harness, or "none (no perf-relevant change)" / "pending measurement".
- **Spec changes:** spec IDs updated + `change-log.md` entry, or "none".
- **Requirements matrix:** rows whose status changed.
- **Open questions:** decisions that need the human.

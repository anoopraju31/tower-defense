# Git and PR conventions

## Branches

- `main` is always green (`npm run check` passes).
- One branch per step: `step/1.5-brute-force-index`. Phase gates are tagged: `phase-1-gate`.

## Commits

- Title: `<step>: <imperative summary>` (≤ 72 chars), e.g. `1.5: add BruteForceIndex behind SpatialIndex port`.
- Sub-steps may be separate commits with the same step prefix.
- Body: why, spec IDs touched, measured numbers if any.
- Docs-only commits use the step they belong to, or `docs:` for cross-cutting docs.

## Pull requests

- One PR per step, titled like the commit. Use `.github/pull_request_template.md`.
- PR body links specs by ID and pastes harness output for any number it claims.
- Optimization PRs include the before/after table row exactly as added to NUMBERS.md.

## What never goes in a commit

- Generated benchmark raw dumps larger than 1 MB (summaries only; raw files go to `bench/results/` which is gitignored
  except `*.summary.json`).
- Secrets, `.env` files, local editor settings.

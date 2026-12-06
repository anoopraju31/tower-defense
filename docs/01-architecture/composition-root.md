# Composition root

`src/composition/` is the only place that knows concrete classes. `src/main.ts` calls `bootstrap()` and nothing else.

## Responsibilities

1. **Resolve flags.** Merge defaults ← URL params (`?index=grid&renderer=webgl2`) ← debug panel overrides
   (`src/composition/flags.ts`, PERF-04).
2. **Select adapters.** For each flag, look up the factory for its value in the `AdapterRegistry`. Unknown or
   not-yet-implemented values fall back to the flag's baseline value and log a warning once.
3. **Wire.** Construct ports, build the `World`, the system pipeline, the loop, the UI, and connect the buses.
4. **Hot swap.** When a live-toggle flag changes, rebuild only the affected adapter (for example, a new `SpatialIndex`
   or `Renderer`) and inject it into the running game without reload. State that the adapter owns is rebuilt from the
   world (indexes are rebuilt every tick anyway; renderers rebuild their GPU/offscreen resources).
5. **Dispose.** On restart or swap, call `dispose()` on replaced adapters so GPU buffers and listeners do not leak.

## Rules

- No game logic here. Only construction and wiring.
- Nothing outside `src/composition` and `src/main.ts` may import from `src/adapters` or `src/render`
  (`dependency-rules.md`).
- Every flag has a **baseline** value that is always registered (asserted by `tests/composition/flags.test.ts`).

## Shape

```ts
// src/main.ts
import { bootstrap } from './composition/root';
bootstrap({ root: document.getElementById('app')!, search: location.search });
```

```ts
// src/composition/root.ts (sketch)
export function bootstrap(opts: BootstrapOptions): AppHandle {
  const flags = createFlagStore(FLAG_DEFINITIONS, parseFlagsFromSearch(opts.search, FLAG_DEFINITIONS));
  // Phase 1+: const index = registry.spatial[flags.get('index')]();  ...
  return { flags, dispose };
}
```

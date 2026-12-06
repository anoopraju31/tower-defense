# Architecture overview

## Goals that shape the architecture

1. **Measurable performance.** Every optimization swaps one implementation for another behind a stable interface, so a
   before/after can be measured on the same build by flipping a flag at runtime.
2. **Determinism.** Same seed + same command log = same game, regardless of display refresh rate or frame timing.
   This makes benchmarks repeatable and gameplay testable headlessly.
3. **Clarity for reviewers.** Layers with one-way dependencies, enforced mechanically.

## Layers

```
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │ UI            src/ui          DOM HUD, panels, overlays, debug panel         │
 ├──────────────────────────────────────────────────────────────────────────────┤
 │ Application   src/app         state machine, CommandBus, EventBus, GameLoop, │
 │                               camera, input                                  │
 ├──────────────────────────────────────────────────────────────────────────────┤
 │ Simulation    src/core        World, stores, system pipeline, commands,      │
 │ core                          events, content types. Pure TypeScript.        │
 ├──────────────────────────────────────────────────────────────────────────────┤
 │ Ports         src/core/ports  Renderer, SpatialIndex, TargetingStrategy,     │
 │                               EntityStore, Clock, Rng, Metrics, FrameScheduler│
 │                               (interfaces only, no runtime code)             │
 ├──────────────────────────────────────────────────────────────────────────────┤
 │ Adapters      src/adapters    BruteForceIndex, UniformGrid, seeded Rng,      │
 │               src/render      Canvas2D, WebGL2 renderers                     │
 │               src/ui/debug    PerfOverlay (Metrics consumer)                 │
 └──────────────────────────────────────────────────────────────────────────────┘
   src/data         game content (towers, enemies, waves, maps) as typed config
   src/composition  composition root + feature flags: the only place that knows concrete classes
```

Dependencies point **downward to abstractions**. The core sees only ports; it never imports an adapter. Adapters
implement ports and depend on core types. The composition root picks adapters from feature flags and injects them.
See `dependency-rules.md` for the exact allowed-import matrix and how it is enforced.

## Runtime data flow (one frame)

```
rAF ─► GameLoop.frame(now)
         │  elapsed = clamp(now - last) × speed           (paused ⇒ 0)
         │  accumulator += elapsed
         │  while accumulator ≥ SIM_DT and steps < MAX_STEPS:
         │      CommandQueue.drainInto(world)              (player intents, at tick boundary)
         │      Pipeline.tick(world, SIM_DT)               (systems in fixed order, SIM-04)
         │      accumulator -= SIM_DT
         │  alpha = accumulator / SIM_DT
         ├─► EventBus.flush()        core events ─► UI dirty flags, audio, effects
         ├─► Renderer.render(view, camera, alpha)          (interpolated prev→current)
         └─► UI.commit()             DOM writes only for dirty widgets
```

## Key decisions (ADRs)

| ADR     | Decision                                                                                |
| ------- | --------------------------------------------------------------------------------------- |
| ADR-001 | TypeScript strict + Vite, no game framework                                             |
| ADR-002 | Single rAF loop, fixed 60 Hz timestep, accumulator, max-steps cap, render interpolation |
| ADR-003 | Struct-of-arrays typed-array stores (target), object stores (baseline)                  |
| ADR-004 | Uniform-grid spatial index (target), brute force (baseline)                             |
| ADR-005 | Renderer staging: Canvas2D baseline → Canvas2D optimized → WebGL2 instancing            |
| ADR-006 | Player actions as Commands, core outputs as Events                                      |

## Baseline-then-optimize

Phases 1 to 4 build an honest naive implementation of every port. Phase 6 adds optimized implementations next to them.
Both stay selectable through feature flags (`src/composition/flags.ts`, PERF-04), so the demo can show each
optimization's effect live on the same build.

## Where to read next

`dependency-rules.md` → `ports-and-adapters.md` → `composition-root.md` → `solid-mapping.md` → ADRs.

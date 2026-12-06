# Dependency rules

These rules are **mechanically checked**. A violation fails `npm run lint` and `npm test`.

## Folders

| Folder            | Contents                                                                   |
| ----------------- | -------------------------------------------------------------------------- |
| `src/core`        | Simulation: world, stores, systems, commands, events, content types. Pure. |
| `src/core/ports`  | Interfaces the core and outer layers share. **Type declarations only.**    |
| `src/adapters`    | Non-render port implementations (spatial indexes, RNG, metrics recorder).  |
| `src/render`      | Renderer implementations (Canvas2D, WebGL2).                               |
| `src/app`         | Loop, state machine, command bus, event bus, camera, input.                |
| `src/ui`          | DOM HUD, panels, overlays, debug panel, perf overlay.                      |
| `src/data`        | Content config (towers, enemies, waves, maps).                             |
| `src/composition` | Composition root and feature flags.                                        |
| `src/main.ts`     | Entry point; calls the composition root.                                   |

## Allowed imports (row may import column)

| from \ to                  | core | adapters | render | app | ui  | data | composition |
| -------------------------- | :--: | :------: | :----: | :-: | :-: | :--: | :---------: |
| **core**                   |  ✅  |    ❌    |   ❌   | ❌  | ❌  |  ❌  |     ❌      |
| **adapters**               |  ✅  |    ✅    |   ❌   | ❌  | ❌  |  ❌  |     ❌      |
| **render**                 |  ✅  |    ❌    |   ✅   | ❌  | ❌  |  ❌  |     ❌      |
| **app**                    |  ✅  |    ❌    |   ❌   | ✅  | ❌  |  ❌  |     ❌      |
| **ui**                     |  ✅  |    ❌    |   ❌   | ✅  | ✅  |  ❌  |     ❌      |
| **data**                   |  ✅  |    ❌    |   ❌   | ❌  | ❌  |  ✅  |     ❌      |
| **composition**, `main.ts` |  ✅  |    ✅    |   ✅   | ✅  | ✅  |  ✅  |     ✅      |

Notes:

- `app` uses the `Renderer` **port**, never a concrete renderer. Concrete renderers are injected by the composition root.
- `ui` reads app state and dispatches commands through the `CommandBus`. It never mutates the world (ADR-006).
- `data` may import core **types** (to type its config) but holds no logic beyond validation.
- Tests (`tests/**`, `*.test.ts`) may import anything.

## Additional core purity rules

| Rule                                                                                                                  | Why                           | Enforced by                                                                                              |
| --------------------------------------------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| No DOM / browser globals in `src/core` (`window`, `document`, `performance`, `requestAnimationFrame`, timers, `Date`) | Headless determinism          | ESLint `no-restricted-globals`; `tsconfig.core.json` compiles core with `lib: ["ES2022"]` (no DOM types) |
| No `Math.random` in `src/core`                                                                                        | Use the injected seeded `Rng` | ESLint `no-restricted-properties`                                                                        |
| `src/core/ports` contains no runtime code (no classes, functions, or values)                                          | Ports are pure contracts      | ESLint `no-restricted-syntax` on `src/core/ports/**`                                                     |
| No `setTimeout` / `setInterval` / `requestAnimationFrame` anywhere except `src/app/loop/**` and composition           | One loop total (brief P8)     | ESLint `no-restricted-globals`                                                                           |

## Enforcement

1. **ESLint** (`eslint.config.js`): per-folder `no-restricted-imports` patterns, plus the globals/properties/syntax rules
   above. Gives feedback in the editor.
2. **Architecture test** (`tests/architecture/dependency-rules.test.ts`): walks `src/`, resolves every relative import,
   and checks the matrix above. This is the source of truth; it does not depend on glob-matching subtleties.
3. **Lint-rule test** (`tests/architecture/lint-rules.test.ts`): lints known-bad snippets with the real config and asserts
   each rule fires, so the rules cannot be silently weakened.

Changing this matrix requires an ADR or a `change-log.md` entry, plus updating both the ESLint config and the test.

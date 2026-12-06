# APP-03: Input

- **ID:** APP-03
- **Status:** Accepted (Phase 2 scope); hotkeys for pause/speed/upgrade/sell added in 4.4
- **Implements requirements:** F7 (placement UI), Q1, P4
- **Built in step(s):** 2.3, 4.4
- **Related:** RND-05, APP-02, UI-02

## Purpose

Turn pointer and keyboard input into camera moves, selection, and commands, without the UI ever mutating the world.

## Contract

Two layers:

1. **`DomInputSource`** (`src/app/input/dom-input-source.ts`): attaches DOM listeners (`pointer*`, `wheel`, `key*`,
   `contextmenu`, `blur`) and converts them into normalized `InputEvent`s (screen coordinates in CSS pixels relative to
   the canvas) queued until the next frame. `drain()` returns and clears the queue. `dispose()` removes all listeners.
2. **`InputController`** (`src/app/input/input-controller.ts`): pure logic, run once per frame:
   `update(events: readonly InputEvent[], frameMs: number)`. Owns no DOM. Uses `Camera`, a `CommandSink`, the world
   (read-only, for hover validation and tower lookup), and `UiState`.

```ts
type InputEvent =
  | { kind: 'pointer-move'; x; y }
  | { kind: 'pointer-down'; x; y; button; shift }
  | { kind: 'pointer-up'; x; y; button; shift }
  | { kind: 'pointer-leave' }
  | { kind: 'wheel'; x; y; deltaY }
  | { kind: 'key-down'; key; shift; repeat }
  | { kind: 'key-up'; key }
  | { kind: 'blur' };

interface UiState extends RenderOverlay {
  // app state shared with the renderer overlay and (Phase 4) the panels
  buildType: TowerTypeId | null;
  selectedTowerId;
  hoverTileX;
  hoverTileY;
  hoverValid;
  previewRange;
}
```

### Bindings (Phase 2; Phase 3 adds the last four rows)

| Input                                    | Action                                                                              |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| `1`–`9`                                  | Enter build mode for tower type N (catalog order); same key again exits             |
| Left click (moved < 5 px) in build mode  | `PlaceTower` on the hovered tile. Leaves build mode on success unless Shift is held |
| Left click otherwise                     | Select the tower on that tile, or clear the selection                               |
| Left drag (≥ 5 px), middle or right drag | Pan the camera                                                                      |
| Right click (no drag), `Escape`          | Leave build mode, else clear the selection                                          |
| Wheel                                    | Zoom about the cursor (`factor = exp(−deltaY × 0.0015)`)                            |
| `W A S D` / arrows                       | Pan at 900 CSS px/s (frame-time based: camera is presentation, not simulation)      |
| `+` / `-`                                | Zoom about the viewport center                                                      |
| `U`                                      | `UpgradeTower` on the selected tower                                                |
| `X` / `Delete`                           | `SellTower` on the selected tower (selection clears when it disappears)             |
| `T`                                      | `SetTargetingMode`: cycle first → last → strongest → closest on the selected tower  |
| `N` / `Space`                            | `CallNextWave`                                                                      |

The Phase 3 keys keep the game fully playable before the tower panel and HUD (UI-02/UI-03, Phase 4), which will
dispatch the same commands from buttons.

Hover: each frame the pointer's tile is recomputed (the camera may have moved). In build mode `hoverValid` uses the core
`validateCommand` for `PlaceTower`, so the preview and the real rule can never disagree.

## Invariants

1. The controller changes the world only through `CommandSink.dispatch`.
2. Input is processed once per frame, in arrival order; no handler runs logic from inside DOM callbacks except queuing.
3. Held keys are released on `blur` (no stuck panning after Alt-Tab).
4. A drag never also counts as a click.
5. `selectedTowerId` is cleared when that tower no longer exists.

## Edge cases

| Case                                       | Expected behavior                        |
| ------------------------------------------ | ---------------------------------------- |
| Pointer leaves canvas                      | hover cleared                            |
| Key repeat events                          | ignored for toggles (build mode)         |
| Number key beyond catalog size             | ignored                                  |
| Game won/lost                              | build mode is cleared                    |
| Typing in a text field (later settings UI) | events from editable targets are ignored |

## Performance budget

O(events) per frame; negligible.

## Tests

| Test                                                                                                              | Kind                                | File                                 |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------ |
| build mode, click-to-place, shift to stay, invalid placement, selection, drag vs click, wheel zoom, key pan, blur | unit (pure controller, fake events) | `tests/app/input-controller.test.ts` |

## Open questions

- Touch pinch-zoom: deferred (RND-05 open question).

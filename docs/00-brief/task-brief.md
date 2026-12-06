# Task brief (verbatim)

> Source: the take-home assignment text, copied without edits. Do not modify this file; record interpretations in
> `requirements-matrix.md` and `glossary.md` instead.

---

Build a polished, playable browser-based tower defense game. The player defends a base from waves of enemies by placing and upgrading towers.

Functional:

- Playable start to finish with no external services.
- At least 50 waves, at least 3 meaningfully different tower types, at least 4 meaningfully different enemy types.
- Towers auto-target and attack. Enemies follow paths to the base.
- Tower placement, upgrading, selling, player health, currency, scoring, victory, game-over.
- Pause, restart, game-speed controls. Difficulty increases progressively.

Performance (stress scenario, simultaneously): 5,000 active enemies, 100 towers, 1,000 active projectiles.

- At least 45 FPS for 95% of frames; fewer than 5% of frames over 33 ms; the game stays interactive.
- Memory broadly stable across a complete 50-wave run.
- Rendering cost must not scale with objects outside the visible area.
- Behavior consistent across displays with different refresh rates.
- No one-timer-or-animation-loop per entity.

Quality: responsive controls, clear visual feedback, smooth animation, readable state, sensible balance, polished presentation. It must feel like a real game, not a tech demo.

Deliverables: a complete runnable project; README (architecture, rendering approach, major bottlenecks, optimizations, how performance was measured); NUMBERS.md in the repo root with a before/after table for every optimization. The demo video is recorded by the human, but you must prepare everything it needs (see Phase 8).

---

Demo video requirements (copied from the "Demo video prep" section of the working instructions, which restates the assignment): 3 to 4 minutes, face on camera, in English, and must show: (1) the constraints at which FPS drops in the initial naive implementation, visibly in the browser; (2) how the optimizations work; (3) the final constraints reached. The first 30 seconds must show the first optimization before/after live (not only numbers), and every optimization needs a live before/after with numbers derived on screen.

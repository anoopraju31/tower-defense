// TEMPORARY developer readout (Phases 2-3): money, health, score, counts, controls help.
// Replaced by the real HUD (UI-01, step 4.2). Writes to the DOM only when text changes.

export interface DevReadoutModel {
  readonly money: number;
  readonly health: number;
  readonly score: number;
  readonly tick: number;
  readonly enemies: number;
  readonly towers: number;
  readonly projectiles: number;
  readonly status: string;
  readonly wave: string;
  readonly mode: string;
}

export interface DevReadout {
  update(model: DevReadoutModel): void;
  dispose(): void;
}

export function mountDevReadout(root: HTMLElement, help: string): DevReadout {
  const box = document.createElement('div');
  box.className = 'dev-readout';
  const stats = document.createElement('div');
  const helpLine = document.createElement('div');
  helpLine.className = 'dev-readout-help';
  helpLine.textContent = help;
  box.append(stats, helpLine);
  root.appendChild(box);
  let last = '';
  return {
    update(m) {
      const text =
        `${m.wave} · Gold ${m.money} · Health ${m.health} · Score ${m.score} · ` +
        `Enemies ${m.enemies} · Towers ${m.towers} · Projectiles ${m.projectiles} · ` +
        `t=${(m.tick / 60).toFixed(0)}s · ${m.status}${m.mode ? ` · ${m.mode}` : ''}`;
      if (text !== last) {
        stats.textContent = text;
        last = text;
      }
    },
    dispose: () => box.remove(),
  };
}

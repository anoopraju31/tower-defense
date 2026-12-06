// Phase 0 application shell: proves the composition root boots and shows the resolved feature flags.
// Replaced by the real menu/HUD in Phase 4 (UI-01..03) and the debug panel in Phase 5/6 (PERF-04).

export interface ShellFlagRow {
  readonly key: string;
  readonly value: string;
  readonly options: string;
  readonly live: boolean;
}

export interface ShellModel {
  readonly title: string;
  readonly subtitle: string;
  readonly flags: readonly ShellFlagRow[];
  readonly warnings: readonly string[];
}

export interface ShellHandle {
  update(model: ShellModel): void;
  dispose(): void;
}

export function mountShell(root: HTMLElement, model: ShellModel): ShellHandle {
  const container = document.createElement('main');
  container.className = 'shell';
  root.appendChild(container);

  const render = (m: ShellModel): void => {
    container.replaceChildren(
      el('h1', m.title),
      el('p', m.subtitle, 'shell-subtitle'),
      flagsTable(m.flags),
      ...(m.warnings.length > 0 ? [warningsList(m.warnings)] : []),
    );
  };
  render(model);

  return {
    update: render,
    dispose: () => container.remove(),
  };
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text: string,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function flagsTable(rows: readonly ShellFlagRow[]): HTMLElement {
  const table = document.createElement('table');
  table.className = 'shell-flags';
  const head = table.createTHead().insertRow();
  for (const label of ['Flag', 'Value', 'Options', 'Live']) head.appendChild(el('th', label));
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    tr.appendChild(el('td', row.key));
    tr.appendChild(el('td', row.value));
    tr.appendChild(el('td', row.options));
    tr.appendChild(el('td', row.live ? 'yes' : 'reload'));
  }
  return table;
}

function warningsList(warnings: readonly string[]): HTMLElement {
  const list = el('ul', '', 'shell-warnings');
  for (const w of warnings) list.appendChild(el('li', w));
  return list;
}

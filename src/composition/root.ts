// Composition root: the only module that knows concrete classes (docs/01-architecture/composition-root.md).
// Step 0.3 wires flags and the Phase 0 shell. Later steps add adapter selection per flag (spatial index, store,
// renderer, ...) and hot-swapping on flag change.
import { mountShell } from '../ui/shell';
import type { ShellModel } from '../ui/shell';
import { FLAG_DEFINITIONS } from './flag-definitions';
import type { FlagDefinitions } from './flag-definitions';
import { createFlagStore, flagsToSearch, parseFlagsFromSearch, validateDefinitions } from './flags';
import type { FlagStore } from './flags';

export interface BootstrapOptions {
  readonly root: HTMLElement;
  /** `location.search` at boot. */
  readonly search: string;
  /** Called with the new query string when flags change at runtime (keeps the URL shareable). */
  readonly onFlagsUrlChange?: (search: string) => void;
}

export interface AppHandle {
  readonly flags: FlagStore<FlagDefinitions>;
  dispose(): void;
}

export function bootstrap(options: BootstrapOptions): AppHandle {
  const definitionProblems = validateDefinitions(FLAG_DEFINITIONS);
  if (definitionProblems.length > 0) {
    throw new Error(`Invalid flag definitions:\n${definitionProblems.join('\n')}`);
  }

  const parsed = parseFlagsFromSearch(options.search, FLAG_DEFINITIONS);
  for (const warning of parsed.warnings) console.warn(`[flags] ${warning}`);
  const flags = createFlagStore(FLAG_DEFINITIONS, parsed.values);

  const shell = mountShell(options.root, shellModel(flags, parsed.warnings));
  const unsubscribe = flags.subscribe(() => {
    shell.update(shellModel(flags, parsed.warnings));
    options.onFlagsUrlChange?.(flagsToSearch(FLAG_DEFINITIONS, flags.snapshot()));
  });

  return {
    flags,
    dispose() {
      unsubscribe();
      shell.dispose();
    },
  };
}

function shellModel(flags: FlagStore<FlagDefinitions>, warnings: readonly string[]): ShellModel {
  const values = flags.snapshot();
  return {
    title: 'Tower Defense',
    subtitle: 'Phase 0: foundation. The simulation, renderer, and game arrive in Phases 1–4.',
    flags: Object.entries(FLAG_DEFINITIONS).map(([key, def]) => ({
      key,
      value: String(values[key as keyof typeof values]),
      options:
        def.kind === 'enum'
          ? def.options.join(' | ')
          : def.kind === 'boolean'
            ? '0 | 1'
            : `${def.min}..${def.max}`,
      live: def.live,
    })),
    warnings,
  };
}

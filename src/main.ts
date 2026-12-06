// Entry point. All wiring lives in the composition root.
import { bootstrap } from './composition/root';

const root = document.getElementById('app');
if (!root) throw new Error('#app element missing from index.html');

const app = bootstrap({
  root,
  search: location.search,
  onFlagsUrlChange: (search) => history.replaceState(null, '', search ? `?${search}` : location.pathname),
});

// Dev convenience: inspect or toggle flags from the console (e.g. __td.flags.set('perf', true)).
// The benchmark harness (step 5.4) will use a documented equivalent.
(globalThis as { __td?: typeof app }).__td = app;

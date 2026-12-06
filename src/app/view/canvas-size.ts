// Spec: RND-05. Reports the canvas CSS size and devicePixelRatio on resize and when DPR changes (monitor switch, zoom).

export type ResizeCallback = (cssWidth: number, cssHeight: number, devicePixelRatio: number) => void;

/** Calls `onResize` now and on every change. Returns a function that stops observing. */
export function observeCanvasSize(element: HTMLElement, onResize: ResizeCallback): () => void {
  const report = () => {
    const rect = element.getBoundingClientRect();
    onResize(rect.width, rect.height, window.devicePixelRatio || 1);
  };
  const resizeObserver = new ResizeObserver(report);
  resizeObserver.observe(element);

  let dprQuery: MediaQueryList | null = null;
  const onDprChange = () => {
    report();
    watchDpr();
  };
  const watchDpr = () => {
    dprQuery?.removeEventListener('change', onDprChange);
    dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    dprQuery.addEventListener('change', onDprChange);
  };
  watchDpr();
  report();

  return () => {
    resizeObserver.disconnect();
    dprQuery?.removeEventListener('change', onDprChange);
  };
}

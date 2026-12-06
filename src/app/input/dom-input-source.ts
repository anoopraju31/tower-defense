// Spec: APP-03. Converts DOM events into queued InputEvents; logic runs later, once per frame (invariant 2).
import type { InputEvent } from './input-events';

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  );
}

export class DomInputSource {
  private queue: InputEvent[] = [];
  private readonly disposers: Array<() => void> = [];

  constructor(
    private readonly canvas: HTMLElement,
    win: Window,
  ) {
    const on = <K extends keyof HTMLElementEventMap>(
      target: HTMLElement,
      type: K,
      handler: (e: HTMLElementEventMap[K]) => void,
      options?: AddEventListenerOptions,
    ) => {
      target.addEventListener(type, handler, options);
      this.disposers.push(() => target.removeEventListener(type, handler, options));
    };
    const onWindow = <K extends keyof WindowEventMap>(type: K, handler: (e: WindowEventMap[K]) => void) => {
      win.addEventListener(type, handler);
      this.disposers.push(() => win.removeEventListener(type, handler));
    };

    on(canvas, 'pointerdown', (e) => {
      canvas.setPointerCapture?.(e.pointerId);
      const p = this.local(e);
      this.queue.push({ kind: 'pointer-down', x: p.x, y: p.y, button: e.button, shift: e.shiftKey });
    });
    on(canvas, 'pointermove', (e) => {
      const p = this.local(e);
      this.queue.push({ kind: 'pointer-move', x: p.x, y: p.y });
    });
    on(canvas, 'pointerup', (e) => {
      const p = this.local(e);
      this.queue.push({ kind: 'pointer-up', x: p.x, y: p.y, button: e.button, shift: e.shiftKey });
    });
    on(canvas, 'pointercancel', () => this.queue.push({ kind: 'blur' }));
    on(canvas, 'pointerleave', () => this.queue.push({ kind: 'pointer-leave' }));
    on(
      canvas,
      'wheel',
      (e) => {
        e.preventDefault();
        const p = this.local(e);
        // deltaMode 1 = lines; normalize to pixels.
        this.queue.push({
          kind: 'wheel',
          x: p.x,
          y: p.y,
          deltaY: e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY,
        });
      },
      { passive: false },
    );
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    onWindow('keydown', (e) => {
      if (isEditable(e.target)) return;
      const key = e.key.toLowerCase();
      if (key.startsWith('arrow') || key === ' ') e.preventDefault(); // no page scroll
      this.queue.push({ kind: 'key-down', key, shift: e.shiftKey, repeat: e.repeat });
    });
    onWindow('keyup', (e) => this.queue.push({ kind: 'key-up', key: e.key.toLowerCase() }));
    onWindow('blur', () => this.queue.push({ kind: 'blur' }));
  }

  /** Returns queued events in arrival order and clears the queue. */
  drain(): readonly InputEvent[] {
    const events = this.queue;
    this.queue = [];
    return events;
  }

  dispose(): void {
    for (const dispose of this.disposers) dispose();
    this.disposers.length = 0;
    this.queue = [];
  }

  private local(e: MouseEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
}

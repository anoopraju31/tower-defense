// A fake CanvasRenderingContext2D that records method calls and style assignments (no DOM needed).
export interface Call {
  method: string;
  args: unknown[];
  fillStyle: unknown;
}

export function createRecordingSurface() {
  const calls: Call[] = [];
  const state: Record<string, unknown> = {};
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      return (...args: unknown[]) => {
        calls.push({ method: prop, args, fillStyle: target.fillStyle });
      };
    },
    set(target, prop: string, value) {
      target[prop] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  const surface = { width: 0, height: 0, getContext: () => ctx };
  const count = (method: string) => calls.filter((c) => c.method === method).length;
  return { surface, calls, count, reset: () => (calls.length = 0) };
}

// Spec: RND-06. Blend between the previous and current tick.
export function lerp(previous: number, current: number, alpha: number): number {
  return previous + (current - previous) * alpha;
}

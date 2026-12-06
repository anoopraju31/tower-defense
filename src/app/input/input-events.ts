// Spec: APP-03. Normalized input, in CSS pixels relative to the canvas top-left.
export type InputEvent =
  | { readonly kind: 'pointer-move'; readonly x: number; readonly y: number }
  | {
      readonly kind: 'pointer-down';
      readonly x: number;
      readonly y: number;
      readonly button: number;
      readonly shift: boolean;
    }
  | {
      readonly kind: 'pointer-up';
      readonly x: number;
      readonly y: number;
      readonly button: number;
      readonly shift: boolean;
    }
  | { readonly kind: 'pointer-leave' }
  | { readonly kind: 'wheel'; readonly x: number; readonly y: number; readonly deltaY: number }
  | { readonly kind: 'key-down'; readonly key: string; readonly shift: boolean; readonly repeat: boolean }
  | { readonly kind: 'key-up'; readonly key: string }
  | { readonly kind: 'blur' };

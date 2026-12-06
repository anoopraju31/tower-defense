import { defineConfig } from 'vite';

// Relative base so dist/ works from any static host path (see ADR-001).
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
  },
});

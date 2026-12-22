import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
// Relative asset paths: Forge serves the panel from a generated sub-path.
// "--mode preview" swaps the Forge bridge for an in-memory stand-in, for previewing without Jira.
export default defineConfig(({ mode }) => ({
  base: './', plugins: [react()], build: { outDir: 'dist', emptyOutDir: true },
  resolve: mode === 'preview' ? { alias: { '@forge/bridge': fileURLToPath(new URL('./dev/bridge.ts', import.meta.url)) } } : {},
}));

import { defineConfig } from 'vite';
// One self-contained file, so any plain Node host can run it.
export default defineConfig({ build: { ssr: 'src/server.ts', outDir: 'dist', emptyOutDir: true, target: 'node22' }, ssr: { noExternal: true } });

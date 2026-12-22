import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
// Relative asset paths: Forge serves the panel from a generated sub-path.
export default defineConfig({ base: './', plugins: [react()], build: { outDir: 'dist', emptyOutDir: true } });

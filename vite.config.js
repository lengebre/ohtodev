import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync } from 'fs';
import { join } from 'path';

// Relative base so the app works at any path (e.g. GitHub Pages at /repo-name/ or user site at /).
const base = './';

/** Plugin: after build, copy index.html → 404.html so GitHub Pages SPA refresh works */
function copy404Plugin() {
  return {
    name: 'copy-404',
    closeBundle() {
      const outDir = join(process.cwd(), 'dist');
      copyFileSync(join(outDir, 'index.html'), join(outDir, '404.html'));
    },
  };
}

export default defineConfig({
  plugins: [react(), copy404Plugin()],
  base,
  resolve: {
    alias: { '@': join(process.cwd(), 'src') },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
});

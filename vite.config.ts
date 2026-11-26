import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
  plugins: [react()],
  server: { port: 3000 },
  build: {
    chunkSizeWarningLimit: 2000,
    // Visualização num único HTML: imagens embutidas no código.
    assetsInlineLimit: process.env.VITE_ROUTER === 'memory' ? 1_000_000 : 4096,
    // Visualização hospedada como um único HTML: sem chunks dinâmicos.
    rollupOptions: process.env.VITE_ROUTER === 'memory' ? { output: { inlineDynamicImports: true } } : {},
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
});

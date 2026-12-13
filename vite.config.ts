import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import pkg from './package.json';

declare const process: { env: Record<string, string | undefined> };

export default defineConfig(({ mode }) => {
  // T148: versão de teste (9.999 moedas, botões de raridade) nunca pode falar com o servidor de verdade.
  if ((mode === 'teste' || process.env.VITE_MODO_TESTE === '1') && process.env.VITE_SERVER === '1') {
    throw new Error('Modo de teste com VITE_SERVER=1 é proibido: o teste gravaria no banco de produção. Use o servidor de homologação.');
  }
  return {
  plugins: [react()],
  // `vite --mode teste` (npm run dev:teste): modo de teste (9999 moedas, botões de raridade) sem variável de
  // ambiente, igual no Windows e no Linux.
  // Versão do jogo (package.json) e build (commit), mostradas discretamente no canto da tela.
  define: { __APP_VERSION__: JSON.stringify(pkg.version), ...(mode === 'teste' ? { 'import.meta.env.VITE_MODO_TESTE': JSON.stringify('1') } : {}) },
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
    // A API (server/api) tem testes próprios, contra Postgres: `cd server/api && npm test`.
    exclude: ['**/node_modules/**', '**/dist/**', 'server/**'],
  },
  };
});

import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  css: { postcss: { plugins: [] } },
  server: { port: 5183 },
  build: { target: 'es2022' },
});

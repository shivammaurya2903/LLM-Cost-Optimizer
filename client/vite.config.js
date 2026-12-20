import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';

const apiProxy = {
  '/api': {
    target: 'http://127.0.0.1:5000',
    changeOrigin: true,
  },
  '/r/': {
    target: 'http://127.0.0.1:5000',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: '127.0.0.1',
    proxy: apiProxy,
  },
  preview: {
    port: 4173,
    host: '127.0.0.1',
    proxy: apiProxy,
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./vitest.setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
    css: false,
    restoreMocks: true,
    // Slow CI/sandboxed jsdom can exceed Vitest's 5 s default; 20 s keeps
    // assertions unchanged while avoiding environment-only flakiness.
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});

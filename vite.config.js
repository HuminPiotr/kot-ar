import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: { input: { main: 'index.html', spike: 'spike/index.html' } },
  },
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
});

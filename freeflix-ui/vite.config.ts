import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/Freeflix': 'http://127.0.0.1:8096',
      '/System': 'http://127.0.0.1:8096',
      '/Users': 'http://127.0.0.1:8096',
      '/Items': 'http://127.0.0.1:8096',
      '/Videos': 'http://127.0.0.1:8096',
      '/Audio': 'http://127.0.0.1:8096',
      '/Sessions': 'http://127.0.0.1:8096',
      '/Library': 'http://127.0.0.1:8096',
      '/ScheduledTasks': 'http://127.0.0.1:8096',
      '/Genres': 'http://127.0.0.1:8096',
      '/Shows': 'http://127.0.0.1:8096',
      '/Startup': 'http://127.0.0.1:8096',
      '/Branding': 'http://127.0.0.1:8096',
      '/Search': 'http://127.0.0.1:8096',
      '/Persons': 'http://127.0.0.1:8096',
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
});

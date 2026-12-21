import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { capturas } from './tools/vite-capturas.js';
import { serviceWorker } from './tools/vite-sw.js';

export default defineConfig({
  root: 'client',
  plugins: [capturas(import.meta.dirname), serviceWorker()],
  // /ws, /api y /salud van al servidor autoritativo (npm run servidor, puerto 8787): un solo origen en desarrollo y compilado.
  server: { host: true, port: 5173, fs: { allow: ['..'] }, proxy: { '/ws': { target: 'ws://127.0.0.1:8787', ws: true }, '/api': 'http://127.0.0.1:8787', '/salud': 'http://127.0.0.1:8787' } },
  preview: { host: true, port: 4173 },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        juego: resolve(import.meta.dirname, 'client/index.html'),
        plantel: resolve(import.meta.dirname, 'client/plantel.html'),
        fichas: resolve(import.meta.dirname, 'client/fichas.html'),
        historial: resolve(import.meta.dirname, 'client/historial.html'),
        planos: resolve(import.meta.dirname, 'client/planos.html'),
      },
    },
  },
});

import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    // Three.js + React Three Fiber + Drei form an isolated ~700-900 kB WebGL vendor chunk
    // that is lazy-loaded only for 3D scenes; raising the warning limit avoids noisy false alarms.
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;

          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }

          if (
            id.includes('node_modules/react-router') ||
            id.includes('node_modules/@remix-run/router')
          ) {
            return 'vendor-router';
          }

          if (
            id.includes('node_modules/three') ||
            id.includes('node_modules/@react-three/') ||
            id.includes('node_modules/three-stdlib') ||
            id.includes('node_modules/troika-') ||
            id.includes('node_modules/maath') ||
            id.includes('node_modules/meshline') ||
            id.includes('node_modules/camera-controls') ||
            id.includes('node_modules/detect-gpu') ||
            id.includes('node_modules/stats') ||
            id.includes('node_modules/suspend-react') ||
            id.includes('node_modules/its-fine') ||
            id.includes('node_modules/zustand')
          ) {
            return 'vendor-three';
          }

          if (
            id.includes('node_modules/recharts') ||
            id.includes('node_modules/d3-') ||
            id.includes('node_modules/victory-vendor') ||
            id.includes('node_modules/decimal.js-light') ||
            id.includes('node_modules/react-smooth')
          ) {
            return 'vendor-charts';
          }

          if (
            id.includes('node_modules/@tanstack/') ||
            id.includes('node_modules/axios')
          ) {
            return 'vendor-query';
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});

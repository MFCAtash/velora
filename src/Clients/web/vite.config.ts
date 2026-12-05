import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Used only when MSW is disabled (VITE_ENABLE_MOCKS=false).
      '/api': {
        target: 'http://localhost:5080',
        changeOrigin: true
      }
    }
  },
  build: {
    sourcemap: true,
    target: 'es2022'
  }
});

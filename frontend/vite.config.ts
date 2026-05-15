import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import wasm from 'vite-plugin-wasm';
import topLevelAwait from 'vite-plugin-top-level-await';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    wasm(),
    topLevelAwait()
  ],
  // Опціонально: допомагає уникнути деяких проблем з оптимізацією залежностей
  optimizeDeps: {
    exclude: ['argon2-browser']
  }
});
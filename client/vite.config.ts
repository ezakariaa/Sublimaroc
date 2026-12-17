import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000',
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        // Bootstrap 5.3 utilise encore @import : on masque ces avertissements de Sass
        silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'legacy-js-api'],
        quietDeps: true,
      },
    },
  },
});

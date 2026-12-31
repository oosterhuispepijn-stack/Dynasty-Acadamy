import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'vendor-react';
          }
          if (
            id.includes('node_modules/d3-geo')
            || id.includes('node_modules/topojson-client')
            || id.includes('node_modules/world-atlas')
          ) {
            return 'vendor-map';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    watch: { ignored: ['**/test-results/**', '**/playwright-report/**', '**/rust/**', '**/dist/**'] },
  },
  optimizeDeps: { entries: ['index.html'] },
});

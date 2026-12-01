import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // rust/ holds gigabytes of cargo build output; watching it stalls the dev server.
    watch: { ignored: ['**/rust/**', '**/test-results/**', '**/playwright-report/**'] },
  },
  // Only scan the React app's own entry for dependencies, not rust/ui/index.html etc.
  optimizeDeps: { entries: ['index.html'] },
})

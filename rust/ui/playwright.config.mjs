// The React app's e2e suite, unchanged, against the Rust build in rust/ui/dist (ADR-011).
//   rust/ui/build.sh && npx playwright test -c rust/ui/playwright.config.mjs
import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: '../../tests/e2e',
    timeout: 60000,
    use: {
        baseURL: 'http://localhost:5174',
        headless: true
    },
    webServer: {
        command: 'node ../../node_modules/vite/bin/vite.js dist --port 5174 --strictPort',
        url: 'http://localhost:5174',
        // Never reuse: a stray React dev server on 5174 would silently stand in for the Rust build.
        reuseExistingServer: false,
        timeout: 60000
    }
});

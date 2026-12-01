import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './tests/e2e',
    timeout: 60000,
    use: {
        baseURL: 'http://127.0.0.1:5176',
        headless: true,
        channel: process.env.CI ? undefined : 'chrome'
    },
    webServer: {
        command: 'node node_modules/vite/bin/vite.js --port 5176 --strictPort --host 127.0.0.1',
        url: 'http://127.0.0.1:5176',
        reuseExistingServer: !process.env.CI,
        timeout: 60000
    }
});

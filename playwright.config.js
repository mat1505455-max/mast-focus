const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
    testDir: 'tests/e2e',
    timeout: 45000,
    fullyParallel: true,
    workers: 4,
    use: { baseURL: 'http://localhost:4173' },
    webServer: { command: 'node scripts/serve.js', url: 'http://localhost:4173', reuseExistingServer: true },
    projects: [
        { name: 'phone', testIgnore: 'desktop.spec.js', use: { ...devices['Pixel 7'] } },
        { name: 'small phone', testMatch: 'app.spec.js', use: { ...devices['Pixel 7'], viewport: { width: 320, height: 568 } } },
        { name: 'desktop', testMatch: 'desktop.spec.js', use: { viewport: { width: 1280, height: 800 } } }
    ]
});

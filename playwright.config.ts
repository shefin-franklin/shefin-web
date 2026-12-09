import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/browser',
  use: {
    baseURL: 'http://localhost:5273',
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: [
    {
      command: 'node_modules/.bin/tsx tests/browser/server.ts',
      url: 'http://localhost:5100/api/v1/health',
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    },
    ...['portfolio', 'blog', 'auth', 'admin'].map((name, i) => ({
      command: '../../node_modules/.bin/vite --host 127.0.0.1 --port ' + String(5273 + i),
      env: {
        VITE_API_URL: 'http://localhost:5100/api/v1',
        VITE_PORTFOLIO_URL: 'http://localhost:5273',
        VITE_BLOG_URL: 'http://localhost:5274',
        VITE_AUTH_URL: 'http://localhost:5275',
        VITE_ADMIN_URL: 'http://localhost:5276',
      },
      cwd: 'apps/' + name,
      url: 'http://localhost:' + String(5273 + i),
      reuseExistingServer: false,
    })),
  ],
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 } } },
  ],
})

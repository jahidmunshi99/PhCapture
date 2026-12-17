import { defineConfig } from '@playwright/test'

// Launch tests run the built app (out/) in Electron. Run `npm run test:e2e`.
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  reporter: 'list',
  use: { trace: 'off' }
})

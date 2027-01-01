/**
 * 新 UI（/beta）の E2E。モックデータだけを使うので Supabase も認証も不要。
 * 実行: npx playwright test --config=playwright.beta.config.ts
 */
import { defineConfig, devices } from '@playwright/test'

const PORT = 3010

export default defineConfig({
  testDir: './tests/beta',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  timeout: 60_000,
  use: { baseURL: `http://localhost:${PORT}`, screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx next dev --port ${PORT}`,
    url: `http://localhost:${PORT}/beta`,
    reuseExistingServer: true,
    timeout: 180_000,
    // 実環境に接続しないようにダミーで上書きする
    env: {
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'offline-dummy',
      SUPABASE_SERVICE_ROLE_KEY: 'offline-dummy',
    },
  },
})

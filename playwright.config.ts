import { defineConfig, devices } from '@playwright/test';

/*
 * 画面を通しで試すテスト（E2E）。Firebase Emulator とダミーデータの上で動かす。
 *   npm run e2e   … Emulator の起動・ダミーデータの投入・テストをまとめて行う（Java が必要）
 * 公開ページ → お問い合わせ → 管理画面 の順に、1つずつ動かす
 * （管理画面で階を解放するので、先に「未解放のデータが通信に出ないこと」を確かめる）。
 */
const PORT = 4174;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  outputDir: 'test-results',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    screenshot: 'on',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx vite build --mode emulator --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});

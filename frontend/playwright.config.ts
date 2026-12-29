import { defineConfig, devices } from '@playwright/test'

// Own ports and database, so the tests never touch the data you work with.
const API_PORT = 8011
const WEB_PORT = 4183
const environment = {
  GENTIAN_DATABASE_URL: 'sqlite:///data/e2e.db',
  GENTIAN_UPLOAD_DIR: 'data/e2e-prescriptions',
}

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  workers: 2,
  reporter: 'line',
  use: { baseURL: `http://localhost:${WEB_PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `uv run python -m app.seed --reset && uv run uvicorn --factory app.main:create_app --port ${API_PORT}`,
      cwd: '../backend',
      env: environment,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      timeout: 60_000,
      reuseExistingServer: true,
    },
    {
      command: `npm run build && npx vite preview --port ${WEB_PORT} --strictPort --bypass-lock`,
      env: { GENTIAN_API: `http://127.0.0.1:${API_PORT}` },
      url: `http://localhost:${WEB_PORT}`,
      timeout: 90_000,
      reuseExistingServer: true,
    },
  ],
})

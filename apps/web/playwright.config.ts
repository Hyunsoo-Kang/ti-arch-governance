import { defineConfig, devices } from '@playwright/test'

const ci = Boolean(process.env['CI'])
// E2E_ISOLATED=1 (`pnpm --filter web e2e:isolated`): `pnpm dev`(API :4000, 웹 :3000)를 띄워 둔 채로
// 별도 포트(API :4100, 웹 :3100)에 E2E 전용 서버를 띄운다. 웹은 build+start(dev 서버는 .next/dev 를 써서 충돌 없음).
const isolated = Boolean(process.env['E2E_ISOLATED'])

const apiPort = isolated ? 4100 : 4000
const webPort = isolated ? 3100 : 3000
const apiOrigin = `http://localhost:${apiPort}`
const webOrigin = `http://localhost:${webPort}`

// `next build` 가 next-env.d.ts 를 .next/types 경로로 바꿔 쓰므로, 빌드 직후(실패해도) 커밋본으로 되돌린다.
const isolatedWebCommand = `(pnpm build; s=$?; git checkout -- next-env.d.ts; exit $s) && pnpm exec next start -p ${webPort}`

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  timeout: 60_000,
  retries: ci ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? webOrigin,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: ci ? 'retain-on-first-failure' : 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'pnpm --filter api start:e2e',
      url: `${apiOrigin}/api/v1/divisions`,
      env: {
        MAIL_DRIVER: 'capture',
        SMS_DRIVER: 'capture',
        // 007: E2E는 각본 모델·로컬 저장소(research R14)
        AI_PROVIDER: 'scripted',
        OBJECT_STORAGE: 'local',
        ...(isolated ? { PORT: String(apiPort), ALLOWED_ORIGINS: webOrigin } : {}),
      },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'pipe',
    },
    {
      command: isolated
        ? isolatedWebCommand
        : ci
          ? 'pnpm --filter web build && pnpm --filter web start --port 3000'
          : 'pnpm --filter web dev',
      url: `${webOrigin}/login`,
      ...(isolated ? { env: { API_ORIGIN: apiOrigin } } : {}),
      reuseExistingServer: !ci && !isolated,
      timeout: 300_000,
      stdout: 'pipe',
    },
  ],
})

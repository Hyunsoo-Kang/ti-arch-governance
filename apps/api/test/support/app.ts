import type { Server } from 'node:http'
import type { INestApplication, LoggerService } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import supertest from 'supertest'
import { inject } from 'vitest'
import { AppModule } from '../../src/app.module.js'
import { configureApp } from '../../src/app.factory.js'

export const TEST_ORIGIN = 'http://localhost:3000'
export const TEST_CRON_SECRET = 'cron-secret-for-tests-only'
export const TEST_PROXY_SECRET = 'test-proxy-secret-0001'
export const TEST_PII_KEY = 'test-pii-key-0123456789abcdef01234567'

export const testEnv = (): Record<string, string> => ({
  NODE_ENV: 'test',
  DATABASE_URL: inject('appUrl'),
  INTERNAL_PROXY_SECRET: TEST_PROXY_SECRET,
  CRON_SECRET: TEST_CRON_SECRET,
  ALLOWED_EMAIL_DOMAINS: 'example.com',
  BOOTSTRAP_ADMIN_EMAILS: 'boot@example.com',
  AUTH_CODE_PEPPER: 'test-pepper-0123456789abcdef0123456789',
  PII_ENCRYPTION_KEY: TEST_PII_KEY,
  SMS_DRIVER: 'capture',
  SESSION_IDLE_HOURS: '2',
  SESSION_ABSOLUTE_HOURS: '12',
  ALLOWED_ORIGINS: TEST_ORIGIN,
  MAIL_DRIVER: 'capture',
  MAIL_FROM: 'TI <no-reply@example.com>',
})

export interface TestApp {
  app: INestApplication
  http: () => ReturnType<typeof supertest>
  close: () => Promise<void>
}

export async function createTestApp(
  overrides: Record<string, string> = {},
  logger: LoggerService | false = false,
): Promise<TestApp> {
  Object.assign(process.env, testEnv(), overrides)
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile()
  const app = moduleRef.createNestApplication({ logger })
  configureApp(app)
  await app.init()
  return {
    app,
    http: () => supertest(app.getHttpServer() as Server),
    close: () => app.close(),
  }
}

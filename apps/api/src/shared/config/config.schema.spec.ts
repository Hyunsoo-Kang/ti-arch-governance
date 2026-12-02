import { describe, expect, it } from 'vitest'
import { configSchema } from './config.schema.js'

const valid = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://app_rw:x@localhost:5432/tig',
  INTERNAL_PROXY_SECRET: 'a'.repeat(16),
  ALLOWED_EMAIL_DOMAINS: 'Example.com, corp.example.com',
  AUTH_CODE_PEPPER: 'p'.repeat(32),
  PII_ENCRYPTION_KEY: 'e'.repeat(32),
  ALLOWED_ORIGINS: 'http://localhost:3000',
  MAIL_DRIVER: 'capture',
  MAIL_FROM: 'TI <no-reply@example.com>',
}

describe('configSchema', () => {
  it('쉼표 목록을 소문자 배열로 바꾼다', () => {
    const config = configSchema.parse(valid)
    expect(config.ALLOWED_EMAIL_DOMAINS).toEqual(['example.com', 'corp.example.com'])
    expect(config.BOOTSTRAP_ADMIN_EMAILS).toEqual([])
  })

  it('production에서 capture 메일을 거부한다', () => {
    expect(configSchema.safeParse({ ...valid, NODE_ENV: 'production' }).success).toBe(false)
  })

  it('32바이트보다 짧은 pepper를 거부한다', () => {
    expect(configSchema.safeParse({ ...valid, AUTH_CODE_PEPPER: 'short' }).success).toBe(false)
  })

  it('smtp는 계정과 앱 비밀번호가 필요하고 Gmail이 기본 서버다', () => {
    expect(configSchema.safeParse({ ...valid, MAIL_DRIVER: 'smtp' }).success).toBe(false)
    const config = configSchema.parse({
      ...valid,
      MAIL_DRIVER: 'smtp',
      SMTP_USER: 'ti@example.com',
      SMTP_PASSWORD: 'app-pass',
    })
    expect(config).toMatchObject({ SMTP_HOST: 'smtp.gmail.com', SMTP_PORT: 465 })
  })

  it('twilio는 계정 SID·API 키와, 문자에는 발신 번호나 메시징 서비스가 필요하다', () => {
    const twilio = { TWILIO_ACCOUNT_SID: 'AC1', TWILIO_API_KEY_SID: 'SK1', TWILIO_API_KEY_SECRET: 's' }
    expect(configSchema.safeParse({ ...valid, MAIL_DRIVER: 'twilio' }).success).toBe(false)
    expect(configSchema.safeParse({ ...valid, MAIL_DRIVER: 'twilio', ...twilio }).success).toBe(true)
    expect(configSchema.safeParse({ ...valid, SMS_DRIVER: 'twilio', ...twilio }).success).toBe(false)
    expect(
      configSchema.safeParse({ ...valid, SMS_DRIVER: 'twilio', ...twilio, TWILIO_SMS_FROM: '+15005550006' })
        .success,
    ).toBe(true)
  })

  it('production에서는 문자도 capture를 쓸 수 없다', () => {
    expect(
      configSchema.safeParse({ ...valid, NODE_ENV: 'production', MAIL_DRIVER: 'resend', RESEND_API_KEY: 'k' })
        .success,
    ).toBe(false)
  })

  it('resend는 API 키가 필요하다', () => {
    expect(configSchema.safeParse({ ...valid, MAIL_DRIVER: 'resend' }).success).toBe(false)
  })

  it('production에서 각본 모델·로컬 저장소를 거부하고, supabase 저장소는 키가 필요하다', () => {
    const prod = {
      ...valid,
      NODE_ENV: 'production',
      MAIL_DRIVER: 'resend',
      RESEND_API_KEY: 'k',
      SMS_DRIVER: 'bypass',
    }
    expect(configSchema.safeParse(prod).success).toBe(true)
    expect(configSchema.safeParse({ ...prod, AI_PROVIDER: 'scripted' }).success).toBe(false)
    expect(configSchema.safeParse({ ...prod, OBJECT_STORAGE: 'local' }).success).toBe(false)
    expect(configSchema.safeParse({ ...valid, OBJECT_STORAGE: 'supabase' }).success).toBe(false)
    expect(configSchema.parse(valid)).toMatchObject({ AI_PROVIDER: 'live' })
  })
})

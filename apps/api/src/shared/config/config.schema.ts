import { z } from 'zod'

const csv = z.string().transform((value) =>
  value
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0),
)

export const configSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.url(),
    INTERNAL_PROXY_SECRET: z.string().min(16),
    /** Vercel Cron 요청 인증(Authorization: Bearer). 없으면 cron 엔드포인트는 모두 401 */
    CRON_SECRET: z.string().min(16).optional(),
    ALLOWED_EMAIL_DOMAINS: csv.pipe(z.array(z.string()).min(1)),
    BOOTSTRAP_ADMIN_EMAILS: csv.default([]),
    FIXED_CODE_EMAILS: csv.default([]),
    FIXED_CODE: z
      .string()
      .regex(/^\d{6}$/, '6자리 숫자')
      .optional(),
    AUTH_CODE_PEPPER: z.string().min(32),
    SESSION_IDLE_HOURS: z.coerce.number().positive().default(168),
    SESSION_ABSOLUTE_HOURS: z.coerce.number().positive().default(168),
    ALLOWED_ORIGINS: csv.pipe(z.array(z.url()).min(1)),
    MAIL_DRIVER: z.enum(['twilio', 'smtp', 'resend', 'capture']),
    SMS_DRIVER: z.enum(['twilio', 'bypass', 'capture']).default('capture'),
    PII_ENCRYPTION_KEY: z.string().min(32),
    TWILIO_ACCOUNT_SID: z.string().optional(),
    TWILIO_API_KEY_SID: z.string().optional(),
    TWILIO_API_KEY_SECRET: z.string().optional(),
    TWILIO_SMS_FROM: z.string().optional(),
    TWILIO_MESSAGING_SERVICE_SID: z.string().optional(),
    MAIL_FROM: z.string().min(3),
    RESEND_API_KEY: z.string().optional(),
    SMTP_HOST: z.string().default('smtp.gmail.com'),
    SMTP_PORT: z.coerce.number().int().positive().default(465),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
  })
  .superRefine((config, ctx) => {
    if (config.FIXED_CODE_EMAILS.length > 0 && !config.FIXED_CODE) {
      ctx.addIssue({ code: 'custom', path: ['FIXED_CODE'], message: 'FIXED_CODE_EMAILS를 쓰려면 필요하다' })
    }
    if (config.NODE_ENV === 'production' && config.MAIL_DRIVER === 'capture') {
      ctx.addIssue({
        code: 'custom',
        path: ['MAIL_DRIVER'],
        message: 'production에서는 capture를 쓸 수 없다',
      })
    }
    if (config.NODE_ENV === 'production' && config.SMS_DRIVER === 'capture') {
      ctx.addIssue({ code: 'custom', path: ['SMS_DRIVER'], message: 'production에서는 capture를 쓸 수 없다' })
    }
    const usesTwilio = config.MAIL_DRIVER === 'twilio' || config.SMS_DRIVER === 'twilio'
    if (
      usesTwilio &&
      (!config.TWILIO_ACCOUNT_SID || !config.TWILIO_API_KEY_SID || !config.TWILIO_API_KEY_SECRET)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['TWILIO_API_KEY_SID'],
        message: 'twilio 사용 시 계정 SID와 API 키가 필요하다',
      })
    }
    if (config.SMS_DRIVER === 'twilio' && !config.TWILIO_SMS_FROM && !config.TWILIO_MESSAGING_SERVICE_SID) {
      ctx.addIssue({
        code: 'custom',
        path: ['TWILIO_SMS_FROM'],
        message: '문자 발신 번호나 메시징 서비스 SID가 필요하다',
      })
    }
    if (config.MAIL_DRIVER === 'smtp' && (!config.SMTP_USER || !config.SMTP_PASSWORD)) {
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_USER'],
        message: 'smtp 사용 시 SMTP_USER와 SMTP_PASSWORD가 필요하다',
      })
    }
    if (config.MAIL_DRIVER === 'resend' && !config.RESEND_API_KEY) {
      ctx.addIssue({ code: 'custom', path: ['RESEND_API_KEY'], message: 'resend 사용 시 필요하다' })
    }
  })

export type AppConfig = z.infer<typeof configSchema>

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const result = configSchema.safeParse(env)
  if (!result.success) {
    const fields = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    throw new Error(`환경 변수 오류\n${fields.join('\n')}`)
  }
  return result.data
}

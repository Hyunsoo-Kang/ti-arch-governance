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
    ALLOWED_EMAIL_DOMAINS: csv.pipe(z.array(z.string()).min(1)),
    BOOTSTRAP_ADMIN_EMAILS: csv.default([]),
    AUTH_CODE_PEPPER: z.string().min(32),
    ALLOWED_ORIGINS: csv.pipe(z.array(z.url()).min(1)),
    MAIL_DRIVER: z.enum(['smtp', 'resend', 'capture']),
    MAIL_FROM: z.string().min(3),
    RESEND_API_KEY: z.string().optional(),
    SMTP_HOST: z.string().default('smtp.gmail.com'),
    SMTP_PORT: z.coerce.number().int().positive().default(465),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
  })
  .superRefine((config, ctx) => {
    if (config.NODE_ENV === 'production' && config.MAIL_DRIVER === 'capture') {
      ctx.addIssue({
        code: 'custom',
        path: ['MAIL_DRIVER'],
        message: 'production에서는 capture를 쓸 수 없다',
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

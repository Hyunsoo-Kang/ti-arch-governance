import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

function allowedDomain(): string {
  const fromEnv = process.env['E2E_EMAIL_DOMAIN']
  if (fromEnv) return fromEnv
  try {
    const env = readFileSync(new URL('../../api/.env.local', import.meta.url), 'utf8')
    const line = /^ALLOWED_EMAIL_DOMAINS=(.+)$/m.exec(env)?.[1]
    return line?.split(',')[0]?.trim() || 'example.com'
  } catch {
    return 'example.com'
  }
}

export const DOMAIN = allowedDomain()

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@${DOMAIN}`
}

export function lastMailCode(email: string): string {
  const out = execFileSync('pnpm', ['--filter', 'api', '--silent', 'mail:last', email], { encoding: 'utf8' })
  const code = /인증 코드: (\d{6})/.exec(out)?.[1]
  if (!code) throw new Error(`코드를 찾지 못함: ${out}`)
  return code
}

export function uniquePhone(): string {
  const digits = String(Math.floor(Math.random() * 1e8)).padStart(8, '0')
  return `010-${digits.slice(0, 4)}-${digits.slice(4)}`
}

export function createUser(email: string, name: string, phone = uniquePhone()): string {
  execFileSync('pnpm', ['--filter', 'api', '--silent', 'dev:user', email, name, 'DTI', phone], {
    encoding: 'utf8',
  })
  return phone
}

export function grantAdmin(email: string): void {
  execFileSync('pnpm', ['--filter', 'api', '--silent', 'dev:grant', email, 'admin'], { encoding: 'utf8' })
}

export function grantRole(email: string, role: 'sales' | 'delivery' | 'common_dev', division: string): void {
  execFileSync('pnpm', ['--filter', 'api', '--silent', 'dev:grant', email, role, division], {
    encoding: 'utf8',
  })
}

export function grantArchitect(email: string, area: 'AA' | 'TA' | 'DA', division: string): void {
  execFileSync('pnpm', ['--filter', 'api', '--silent', 'dev:grant', email, 'architect', area, division], {
    encoding: 'utf8',
  })
}

export async function login(page: Page, email: string, phone: string): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('회사 이메일').fill(email)
  await page.getByRole('button', { name: '인증 코드 받기' }).click()
  await page.getByLabel('문자 인증 코드').fill(lastSmsCode(phone))
  await page.waitForURL((url) => url.pathname === '/')
  releaseCodes()
}

function releaseCodes(): void {
  execFileSync('pnpm', ['--filter', 'api', '--silent', 'dev:reset-codes', 'e2e-', '--consumed'], {
    encoding: 'utf8',
  })
}

export function lastSmsCode(phone: string): string {
  const out = execFileSync('pnpm', ['--filter', 'api', '--silent', 'sms:last', phone], { encoding: 'utf8' })
  const code = /인증 코드 (\d{6})/.exec(out)?.[1]
  if (!code) throw new Error(`문자에서 코드를 찾지 못함: ${out}`)
  return code
}

export async function expectNoA11yViolations(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    result.violations.map(
      (v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.html.slice(0, 120)}`).join(', ')}`,
    ),
  ).toEqual([])
}

export async function pick(page: Page, label: string, option: string): Promise<void> {
  await page.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option }).click()
}

export async function signup(
  page: Page,
  email: string,
  name = '김수행',
  phone = uniquePhone(),
): Promise<void> {
  await page.goto('/signup')
  await page.getByLabel('회사 이메일').fill(email)
  await page.getByRole('button', { name: '인증 요청' }).click()
  await page.getByLabel('이메일 인증 코드').waitFor()
  await page.getByLabel('이메일 인증 코드').fill(lastMailCode(email))
  await expect(page.getByRole('img', { name: '이메일 인증 완료' })).toBeVisible()
  await expect(page.getByLabel('이메일 인증 코드')).toBeHidden()
  await page.getByLabel('휴대폰 번호').fill(phone)
  await page.getByRole('button', { name: '인증번호 발송' }).click()
  await page.getByLabel('문자 인증 코드').waitFor()
  await page.getByLabel('문자 인증 코드').fill(lastSmsCode(phone))
  await expect(page.getByRole('img', { name: '휴대폰 인증 완료' })).toBeVisible()
  await page.getByLabel('이름').fill(name)
  await pick(page, '소속 담당', '금융담당')
  await pick(page, '소속 팀', '금융DX1팀')
  await page.getByLabel('직무 (선택)').fill('수행 PM')
  await page.getByRole('button', { name: '가입하기' }).click()
  await expect(page.getByRole('heading', { name: `${name}님, 환영합니다` })).toBeVisible()
  releaseCodes()
}
